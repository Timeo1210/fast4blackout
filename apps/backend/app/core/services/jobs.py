from app.core.services.db import batch_insert_album_imgs, batch_update_album_imgs_url, batch_update_images_minio_keys, delete_album, delete_faces, get_album_imgs, get_albums_from_album_urls, get_expired_albums, get_faces_from_image, get_img_from_id, insert_album, touch_album, update_album_url, upsert_face_centroid, upsert_faces, upsert_image, upsert_images_faces
from app.core.services.cookies import get_scraper_cookies
from app.core.services.face import process_face_image_async
from app.core.services.minio import generate_presigned_url_from_minio_key, upload_failure_screenshot, upload_image_to_minio
import logging

from app.core.services.scrapper import ScrapingError, get_content_from_img_url, get_imgs_from_albums, get_imgs_from_albums_async

logger = logging.getLogger(__name__)

async def update_user_face(user_id: str, image_content: bytes, is_upsert_face_centroid=True, is_optimize_image=True):
    try:
        logger.debug(f"Processing image content for {user_id}...")
        faces = await process_face_image_async(image_content, optimize=is_optimize_image)
        if len(faces) != 1:
            raise ValueError("Multiple faces detected or no face detected.")
        face_model = faces[0]
        if face_model is None:
            return False

        if is_upsert_face_centroid:
            logger.debug(f"Upserting face centroid for {user_id}...")
            await upsert_face_centroid(face_model, user_id)
        

        return face_model
    except ValueError as e:
        raise e
    except Exception as e:
        logger.error(f"Error updating user face: {e}")
        return False


async def update_album_imgs_url(album_urls = None, cookies: list = None):
    """
    Update the image URLs for a given album.
    
    Args:
        album_urls (list): A list of album URLs to scrape.
        
    Returns:
        None
    """
    if not album_urls:
        expired_albums = await get_expired_albums()
        album_urls = [album['album_url'] for album in expired_albums]

    if cookies is None:
        cookies = await get_scraper_cookies()

    albums_imgs_urls = await get_imgs_from_albums_async(album_urls, cookies)
    albums = await get_albums_from_album_urls(album_urls)
    for album, imgs_urls in zip(albums, albums_imgs_urls):
        if not imgs_urls:
            logger.warning(f"No images found for album: {album['name']}")
            continue
        
        try:
            await batch_update_album_imgs_url(album['id'], imgs_urls)
            await touch_album(album['id'])
            logger.info(f"Updated album image URLs for: {album['name']}")
        except Exception as e:
            logger.error(f"Error updating album image URLs for {album['name']}: {e}")


async def add_album(album_data: dict):
    """
    Add a new album to the database.
    
    Args:
        album_data (dict): The data for the new album.
        
    Returns:
        dict: The created album data.
    """
    
    album = await insert_album(album_data)
    
    albums_imgs_url = await get_imgs_from_albums_async([album_data['album_url']])
    album_imgs_url = albums_imgs_url[0]

    if not album_imgs_url:
        logger.warning(f"No images found for album: {album_data['name']}")
        raise ValueError(f"No images found for album: {album_data['name']}")
    
    album_imgs = await batch_insert_album_imgs(album['id'], album_imgs_url)

    if not album_imgs:
        logger.warning(f"No images inserted for album: {album_data['name']}")
        raise ValueError(f"No images inserted for album: {album_data['name']}")

    return album
    

async def run_album_minio_pipeline(album: dict, album_url: str, cookies: list = None, delete_album_on_failure: bool = False):
    """
    Scrape → store in MinIO → detect faces, for an album row that already exists.

    Args:
        album (dict): The album row to fill.
        album_url (str): The Facebook album URL to scrape.
        cookies (list, optional): Facebook cookies for the scraper.
        delete_album_on_failure (bool): If True, the album and its images are
            deleted when a step before face processing fails. The queued flow
            keeps them instead, so the failure stays visible in the admin.
    """
    album_id = album['id']

    try:
        # Step 2: Scrape image URLs from Facebook
        try:
            albums_imgs_url = await get_imgs_from_albums_async([album_url], cookies)
            album_imgs_url = albums_imgs_url[0] if albums_imgs_url else []
            if not album_imgs_url:
                raise ValueError(f"No images found for album: {album['name']}")
            logger.info(f"[album_pipeline] Step 2/6 — Scraped {len(album_imgs_url)} image URLs")
        except ScrapingError as e:
            if e.screenshot:
                await upload_failure_screenshot(e.screenshot, album_id)
            logger.error(f"[album_pipeline] Step 2/6 FAILED — Scraping failed for album {album_id}: {e}")
            raise
        except Exception as e:
            logger.error(f"[album_pipeline] Step 2/6 FAILED — Scraping failed for album {album_id}: {e}")
            raise

        # Step 3: Insert images in DB
        try:
            album_imgs = await batch_insert_album_imgs(album_id, album_imgs_url)
            if not album_imgs:
                raise ValueError(f"No images inserted for album: {album['name']}")
            album_imgs = sorted(album_imgs, key=lambda img: img['id'])
            logger.info(f"[album_pipeline] Step 3/6 — Inserted {len(album_imgs)} images in DB")
        except Exception as e:
            logger.error(f"[album_pipeline] Step 3/6 FAILED — Could not insert images for album {album_id}: {e}")
            raise

        # Step 4: Download each image and upload to MinIO
        minio_updates = []
        try:
            for idx, img in enumerate(album_imgs):
                img_url = album_imgs_url[idx]
                img_content = await get_content_from_img_url(img_url)
                minio_key = await upload_image_to_minio(img_content, album_id, idx)
                minio_updates.append({'id': img['id'], 'minio_key': minio_key})
                logger.info(f"[album_pipeline] Step 4/6 — Uploaded image {idx + 1}/{len(album_imgs)} to MinIO")
        except Exception as e:
            logger.error(f"[album_pipeline] Step 4/6 FAILED — Upload failed at image {len(minio_updates) + 1}/{len(album_imgs)} for album {album_id}: {e}")
            raise

        # Step 5: Batch update minio_keys in DB
        try:
            success = await batch_update_images_minio_keys(minio_updates)
            if not success:
                raise ValueError("batch_update_images_minio_keys returned False")
            logger.info(f"[album_pipeline] Step 5/6 — Updated {len(minio_updates)} minio_keys in DB")
        except Exception as e:
            logger.error(f"[album_pipeline] Step 5/6 FAILED — Could not update minio_keys for album {album_id}: {e}")
            raise

    except Exception as e:
        if delete_album_on_failure:
            logger.error(f"[album_pipeline] ROLLBACK — Deleting album {album_id} and its images due to failure: {e}")
            try:
                deleted = await delete_album(album_id)
                if deleted:
                    logger.info(f"[album_pipeline] ROLLBACK — Album {album_id} and its images deleted successfully")
                else:
                    logger.error(f"[album_pipeline] ROLLBACK — Failed to delete album {album_id}")
            except Exception as rollback_err:
                logger.error(f"[album_pipeline] ROLLBACK ERROR — Could not delete album {album_id}: {rollback_err}")
        raise

    # Step 6: Process faces from MinIO (no rollback here — data is valid, just processing failed)
    try:
        await process_album_imgs(album_id=album_id, use_minio=True)
        logger.info(f"[album_pipeline] Step 6/6 — Face processing complete for album {album_id}")
    except Exception as e:
        logger.error(f"[album_pipeline] Step 6/6 FAILED — Face processing failed for album {album_id}: {e}")
        raise

    return album


async def add_album_with_minio(album_data: dict):
    """
    Full pipeline: insert album → hide from frontend → scrape → insert images →
    upload to MinIO → update minio_keys → process faces → restore album URL.

    If any step before face processing (step 6) fails, the album and its images
    are deleted (rollback) so no partial data is left in the DB.
    """
    original_url = album_data['album_url']

    # Step 1: Insert album in DB
    try:
        album = await insert_album(album_data)
        if not album:
            raise ValueError("insert_album returned None")
        logger.info(f"[add_album_with_minio] Step 1/6 — Album inserted: id={album['id']}, name={album_data['name']}")
    except Exception as e:
        logger.error(f"[add_album_with_minio] Step 1/6 FAILED — Could not insert album '{album_data.get('name')}': {e}")
        raise

    # Step 1b: Hide album from frontend by setting album_url to null
    try:
        await update_album_url(album['id'], None)
        logger.info(f"[add_album_with_minio] Album {album['id']} hidden from frontend (album_url set to null)")
    except Exception as e:
        logger.error(f"[add_album_with_minio] Could not hide album {album['id']} from frontend: {e}")
        # Non-blocking, continue anyway

    await run_album_minio_pipeline(
        album,
        original_url,
        cookies=await get_scraper_cookies(),
        delete_album_on_failure=True,
    )

    # Restore album_url so the frontend can display it
    try:
        await update_album_url(album['id'], original_url)
        logger.info(f"[add_album_with_minio] Album {album['id']} restored (album_url set back)")
    except Exception as e:
        logger.error(f"[add_album_with_minio] Could not restore album_url for album {album['id']}: {e}")

    return album


async def process_album_imgs(album_id, start_img_id=None, use_minio=False, allow_face_count_increase=False, allow_face_count_decrease=False):
    """
    Process images in an album starting from a specific index.

    Args:
        album_id (str): The ID of the album to process.
        start_img_id (int, optional): The ID to start processing images from.
        use_minio (bool, optional): If True, use MinIO presigned URLs instead of image_url.
        allow_face_count_increase (bool, optional): If True, allow adding new faces when more faces are detected than before.
        allow_face_count_decrease (bool, optional): If True, allow deleting faces when fewer faces are detected than before.

    Returns:
        list: A list of processed image data.
    """
    album_imgs = await get_album_imgs(album_id)
    if not album_imgs or len(album_imgs) == 0:
        logger.warning(f"No images found for album ID: {album_id}")
        raise ValueError(f"No images found for album ID: {album_id}")

    if not start_img_id:
        start_img_id = album_imgs[0]['id']

    for img in album_imgs:
        if img['id'] < start_img_id:
            continue

        try:
            logger.debug(f"Processing image: {img['id']}")
            await process_image(img=img, use_minio=use_minio, allow_face_count_increase=allow_face_count_increase, allow_face_count_decrease=allow_face_count_decrease)
        except Exception as e:
            logger.error(f"Error processing image {img['id']}: {e}")


async def process_image(img: dict=None, img_id: str=None, use_minio=False, allow_face_count_increase=False, allow_face_count_decrease=False):
    """
    Process an image to extract face features.

    Args:
        img (dict): The image object to process.
        Or
        img_id (str): The ID of the image to process.
        use_minio (bool, optional): If True, use MinIO presigned URL from minio_key instead of image_url.
        allow_face_count_increase (bool, optional): If True, allow adding new faces when more faces are detected than before.
        allow_face_count_decrease (bool, optional): If True, allow deleting faces when fewer faces are detected than before.

    Returns:
        bool: True if the image was processed successfully, False otherwise.
    """
    if img is None and img_id is not None:
        img = await get_img_from_id(img_id)

    if img is None:
        raise ValueError("No image provided for processing.")

    try:
        if use_minio:
            minio_key = img.get('minio_key')
            if not minio_key:
                raise ValueError(f"No minio_key found for image {img['id']}")
            img_url = generate_presigned_url_from_minio_key(minio_key)
        else:
            img_url = img['image_url']

        img_content = await get_content_from_img_url(img_url)
        faces = await process_face_image_async(img_content)
        if len(faces) == 0:
            logger.debug(f"No faces detected in image {img['id']}.")
            return True
        old_faces = await get_faces_from_image(img['id'])

        faces_to_delete = []
        if len(old_faces) != 0 and len(faces) != len(old_faces):
            if allow_face_count_increase and len(faces) > len(old_faces):
                logger.info(f"More faces detected ({len(faces)}) than existing ({len(old_faces)}) for image {img['id']}. Adding new faces.")
                # Keep existing face IDs for the first N faces, new faces will be inserted
                for index, old_face in enumerate(old_faces):
                    faces[index]['id'] = old_face['id']
                # Remove 'id' key from new faces so DB auto-generates them
                for index in range(len(old_faces), len(faces)):
                    faces[index].pop('id', None)
            elif allow_face_count_decrease and len(faces) < len(old_faces):
                logger.info(f"Fewer faces detected ({len(faces)}) than existing ({len(old_faces)}) for image {img['id']}. Deleting extra faces.")
                # Keep existing face IDs for the detected faces
                for index, face in enumerate(faces):
                    faces[index]['id'] = old_faces[index]['id']
                # Mark extra old faces for deletion
                faces_to_delete = [old_face['id'] for old_face in old_faces[len(faces):]]
            else:
                logger.error(f"Number of faces detected ({len(faces)}) does not match existing faces ({len(old_faces)}) for image {img['id']}. Ignoring old faces.")
                raise ValueError("Face count mismatch.")
        elif old_faces:
            for index, old_face in enumerate(old_faces):
                faces[index]['id'] = old_face['id']

        img['face_count'] = len(faces)
        new_faces = await upsert_faces(faces)
        if not new_faces:
            raise ValueError(f"Failed to upsert faces for image {img['id']}")

        # Delete extra faces if needed
        if faces_to_delete:
            await delete_faces(faces_to_delete)

        await upsert_image(img)

        if len(old_faces) == 0:
            images_faces_data = [{'image_id': img['id'], 'face_id': face['id']} for face in new_faces]
            await upsert_images_faces(images_faces_data)
        elif allow_face_count_increase and len(faces) > len(old_faces):
            # Only link the newly added faces (those without pre-existing IDs)
            new_face_entries = new_faces[len(old_faces):]
            images_faces_data = [{'image_id': img['id'], 'face_id': face['id']} for face in new_face_entries]
            await upsert_images_faces(images_faces_data)
    except Exception as e:
        logger.error(f"Error processing image {img['id']}: {e}", exc_info=True)
        return False






