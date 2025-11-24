from app.core.services.db import batch_insert_album_imgs, batch_update_album_imgs_url, get_album_imgs, get_albums_from_album_urls, get_expired_albums, get_faces_from_image, get_img_from_id, insert_album, touch_album, upsert_face_centroid, upsert_faces, upsert_image, upsert_images_faces
from app.core.services.face import process_face_image_async
import logging

from app.core.services.scrapper import get_content_from_img_url, get_imgs_from_albums, get_imgs_from_albums_async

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
    

async def process_album_imgs(album_id, start_img_id=None):
    """
    Process images in an album starting from a specific index.
    
    Args:
        album_id (str): The ID of the album to process.
        start_img_index (int, optional): The index to start processing images from.
        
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
            # Process the image here
            # For now, we just log the image URL
            logger.debug(f"Processing image: {img['id']}")
            await process_image(img=img)
            # Add your image processing logic here
        except Exception as e:
            logger.error(f"Error processing image {img['id']}: {e}")


async def process_image(img: dict=None, img_id: str=None):
    """
    Process an image to extract face features.

    Args:
        img (dict): The image object to process.
        Or
        img_id (str): The ID of the image to process.
        
    Returns:
        bool: True if the image was processed successfully, False otherwise.
    """
    if img is None and img_id is not None:
        img = await get_img_from_id(img_id)
    
    if img is None:
        raise ValueError("No image provided for processing.")
    
    try:
        img_content = await get_content_from_img_url(img['image_url']) 
        faces = await process_face_image_async(img_content)
        if len(faces) == 0:
            logger.debug(f"No faces detected in image {img['id']}.")
            return True
        old_faces = await get_faces_from_image(img['id'])

        if len(old_faces) != 0 and len(faces) != len(old_faces):
            logger.error(f"Number of faces detected ({len(faces)}) does not match existing faces ({len(old_faces)}) for image {img['id']}. Ignoring old faces.")
            raise ValueError("Face count mismatch.")

        if old_faces:
            for index, old_face in enumerate(old_faces):
                faces[index]['id'] = old_face['id']

        img['face_count'] = len(faces)

        new_faces = await upsert_faces(faces)
        await upsert_image(img)

        if len(old_faces) == 0:
            images_faces_data = [{'image_id': img['id'], 'face_id': face['id']} for face in new_faces]
            await upsert_images_faces(images_faces_data)
    except Exception as e:
        logger.error(f"Error processing image {img['id']}: {e}", exc_info=True)
        return False






