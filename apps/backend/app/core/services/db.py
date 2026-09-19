from datetime import datetime, timedelta, timezone
from logging import config
from app.core.db.session import get_supabase_client
from app.config.env_config import config
import logging

logger = logging.getLogger(__name__)

async def upsert_face_centroid(face_model, user_id):
    try:
        supabase = await get_supabase_client()
        # Assuming you have a function to update the face centroid in the database

        await supabase.rpc(
            'upsert_face_centroid',
            {
                'user_id': user_id,
                'face_vector': face_model['face_vector'],
            }
        ).execute()
        
        return True
    except Exception as e:
        print(f"Error updating face centroid")
        print(e)
        return False

async def upsert_faces(faces_data):
    """
    Upsert face models into the database.
    Faces with 'id' are updated, faces without 'id' are inserted.

    Args:
        faces_data (list): A list of face model data to upsert.

    Returns:
        list: The upserted face data if successful, otherwise None.
    """
    supabase = await get_supabase_client()
    try:
        # Separate faces with id (update) from faces without id (insert)
        faces_to_update = [f for f in faces_data if f.get('id') is not None]
        faces_to_insert = [f for f in faces_data if f.get('id') is None]

        # Remove None id keys from faces to insert
        for face in faces_to_insert:
            face.pop('id', None)

        results = []

        if faces_to_update:
            update_response = await supabase.from_('faces').upsert(faces_to_update).execute()
            if update_response.data:
                results.extend(update_response.data)

        if faces_to_insert:
            insert_response = await supabase.from_('faces').insert(faces_to_insert).execute()
            if insert_response.data:
                results.extend(insert_response.data)

        return results if results else None
    except Exception as e:
        logger.error(f"Error upserting faces {faces_data} : {e}")
        return None

async def delete_faces(face_ids: list):
    """
    Delete faces from the database by their IDs.
    This also deletes related images_faces entries due to cascade.

    Args:
        face_ids (list): A list of face IDs to delete.

    Returns:
        bool: True if deletion was successful, False otherwise.
    """
    if not face_ids:
        return True

    supabase = await get_supabase_client()
    try:
        await supabase.from_('faces').delete().in_('id', face_ids).execute()
        return True
    except Exception as e:
        logger.error(f"Error deleting faces {face_ids}: {e}")
        return False

async def upsert_image(image_data: dict):
    """
    Upsert an image and its relations into the database.
    
    Args:
        image_data (dict): The image data to upsert.
        image_id (str): The ID of the image to upsert.
        
    Returns:
        dict: The upserted image data if successful, otherwise None.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('images').upsert(image_data).execute()

        return response.data if response.data else None
    except Exception as e:
        logger.error(f"Error upserting image {image_data}: {e}")
        return None

async def upsert_images_faces(images_faces_data: list):
    """
    Upsert image faces into the database.
    
    Args:
        images_faces_data (list): A list of image face data to upsert.
        
    Returns:
        list: The upserted image face data if successful, otherwise None.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('images_faces').upsert(images_faces_data).execute()
        return response.data if response.data else None
    except Exception as e:
        logger.error(f"Error upserting images faces: {e}")
        return None

async def get_expired_albums():
    """
    Fetch albums that are expired.
    
    Returns:
        list: A list of expired album URLs.
    """
    logger.debug("Fetching expired albums")
    supabase = await get_supabase_client()
    cutoff = (datetime.now() - timedelta(hours=config.SUPABASE_EXPIRATION_TIME)).isoformat()

    # Fetch albums that have not been updated since the cutoff time
    try:
        response = await supabase.from_('albums').select('*').lt('updated_at', cutoff).execute()
    except Exception as e:
        logger.error(f"Error fetching expired albums: {e}")
        return []
    
    return response.data

async def get_albums_from_album_urls(album_urls: list[str]):
    """
    Fetch album details from the database using the album URLs.
    Args:
        album_urls (list[str]): A list of album URLs to fetch.
        
    Returns:
        list[dict]: A list of album details if found, otherwise an empty list.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('albums').select('*').in_('album_url', album_urls).execute()
        return response.data if response.data else []
    except Exception as e:
        logger.error(f"Error fetching albums from URLs {album_urls}: {e}")
        return []

async def batch_update_album_imgs_url(album_id, images_url):
    """
    Update the image URLs for a given album.
    Args:
        album_id (str): The ID of the album to update.
        images_url (list): A list of image URLs to update.
    Returns:
        list: A list of image URLs found in the album.
    """
    supabase = await get_supabase_client()
    try:
        images = await supabase.table('images').select('*').eq('album_id', album_id).order('id').execute()
    except Exception as e:
        logger.error(f"Error fetching images for album")
        raise e

    updates = []
    for index, image in enumerate(images.data):
        if index < len(images_url):
            merged_image = {**image, **{'image_url': images_url[index]}}
            updates.append(merged_image)
    if updates:
        try:
            await supabase.from_('images').upsert(updates).execute()
        except Exception as e:
            logger.error(f"Error updating album images")
            raise e

async def batch_insert_album_imgs(album_id, images_url): 
    """
    Insert new images into the album.
    
    Args:
        album_id (str): The ID of the album to insert images into.
        images_url (list): A list of image URLs to insert.
        
    Returns:
        list: A list of inserted image data if successful, otherwise None.
    """
    supabase = await get_supabase_client()
    try:
        images_data = [{'album_id': album_id, 'image_url': url} for url in images_url]
        imgs = await supabase.from_('images').insert(images_data).execute()
        return imgs.data if imgs.data else None
    except Exception as e:
        logger.error(f"Error inserting album images: {e}")
        return None

async def touch_album(album_id: str):
    """
    Update the updated_at timestamp for a given album.
    
    Args:
        album_id (str): The ID of the album to update.
        
    Returns:
        bool: True if the update was successful, False otherwise.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('albums').update({'updated_at': "now()"}).eq('id', album_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error updating album updated_at timestamp for {album_id}: {e}")
        return False
    
async def update_album_url(album_id: int, album_url):
    """
    Update the album_url field for a given album.
    Pass None to hide the album from the frontend.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('albums').update({'album_url': album_url}).eq('id', album_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error updating album_url for album {album_id}: {e}")
        return False

async def delete_album(album_id: int):
    """
    Delete an album and its images (cascade) from the database.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('images').delete().eq('album_id', album_id).execute()
        await supabase.from_('albums').delete().eq('id', album_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error deleting album {album_id}: {e}")
        return False

async def insert_album(album_data: dict):
    """
    Insert a new album into the database.
    
    Args:
        album_data (dict): The data for the new album.
        
    Returns:
        dict: The created album data.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('albums').insert(album_data).execute()
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error inserting album: {e}")
        return None
    
async def get_album_imgs(album_id: str):
    """
    Fetch images for a given album.
    
    Args:
        album_id (str): The ID of the album to fetch images for.
        
    Returns:
        list: A list of image URLs in the album.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('images').select('*').eq('album_id', album_id).execute()
        return response.data if response.data else []
    except Exception as e:
        logger.error(f"Error fetching images for album {album_id}: {e}")
        return []
    
async def get_img_from_id(img_id: str):
    """
    Fetch a single image by its ID.
    
    Args:
        img_id (str): The ID of the image to fetch.
        
    Returns:
        dict: The image data if found, otherwise None.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('images').select('*').eq('id', img_id).execute()
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error fetching image with ID {img_id}: {e}")
        return None
    
async def batch_update_images_minio_keys(updates: list[dict]):
    """
    Batch update minio_key for multiple images.

    Args:
        updates: List of dicts with 'id' and 'minio_key' keys.

    Returns:
        bool: True if successful, False otherwise.
    """
    if not updates:
        return True

    supabase = await get_supabase_client()
    try:
        for update in updates:
            await supabase.from_('images').update({'minio_key': update['minio_key']}).eq('id', update['id']).execute()
        return True
    except Exception as e:
        logger.error(f"Error batch updating minio_keys: {e}")
        return False

async def get_faces_from_image(img_id: str):
    """
    Fetch face data from an image by its ID.
    
    Args:
        img_id (str): The ID of the image to fetch faces for.
        
    Returns:
        list: A list of face data if found, otherwise an empty list.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.rpc(
            'get_faces_from_image',
            {
                'p_image_id': img_id
            }
        ).execute()
        return response.data if response.data else []
    except Exception as e:
        logger.error(f"Error fetching faces for image {img_id}: {e}")
        return []

async def delete_album_imgs(album_id: int):
    """
    Delete every image of an album, keeping the album itself.

    Used before re-running a failed album so images are not inserted twice.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('images').delete().eq('album_id', album_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error deleting images of album {album_id}: {e}")
        return False

async def get_album(album_id: int):
    """
    Fetch a single album by its ID.
    """
    supabase = await get_supabase_client()
    try:
        response = await supabase.from_('albums').select('*').eq('id', album_id).execute()
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error fetching album {album_id}: {e}")
        return None


async def get_active_fb_account():
    """
    Fetch the account the scraper should currently use: enabled and not cooling down.

    Activation keeps a single account enabled at a time, so there is normally
    only one candidate; the ordering just keeps the choice deterministic if an
    older install left several enabled.
    """
    supabase = await get_supabase_client()
    now = datetime.now(timezone.utc).isoformat()
    try:
        response = await (
            supabase.from_('fb_accounts')
            .select('*')
            .eq('enabled', True)
            .or_(f'cooldown_until.is.null,cooldown_until.lt.{now}')
            .order('created_at')
            .limit(1)
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error fetching active fb_account: {e}")
        return None

async def activate_fb_account(account_id: str):
    """
    Make this the one account the scraper uses, disabling every other.

    Exclusivity is the point: with several accounts enabled, which one the
    scraper picked was an ordering detail nobody could see from the admin.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('fb_accounts').update({'enabled': False}).neq('id', account_id).execute()
        response = await (
            supabase.from_('fb_accounts')
            .update({'enabled': True, 'cooldown_until': None})
            .eq('id', account_id)
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error activating fb_account {account_id}: {e}")
        return None

async def delete_fb_account(account_id: str):
    """
    Remove a Facebook account and its cookies.
    """
    supabase = await get_supabase_client()
    try:
        await supabase.from_('fb_accounts').delete().eq('id', account_id).execute()
        return True
    except Exception as e:
        logger.error(f"Error deleting fb_account {account_id}: {e}")
        return False

async def upsert_fb_account(name: str, cookies_json: list):
    """
    Create a Facebook account or replace the cookies of the existing one with that name.

    The account then becomes the active one: pasting fresh cookies means "use
    these", and silently storing them behind another account is how the scraper
    ended up browsing as somebody else.
    """
    supabase = await get_supabase_client()
    try:
        existing = await supabase.from_('fb_accounts').select('id').eq('name', name).execute()
        if existing.data:
            account_id = existing.data[0]['id']
            await (
                supabase.from_('fb_accounts')
                .update({'cookies_json': cookies_json})
                .eq('id', account_id)
                .execute()
            )
        else:
            created = await (
                supabase.from_('fb_accounts')
                .insert({'name': name, 'cookies_json': cookies_json})
                .execute()
            )
            if not created.data:
                raise ValueError("insert returned no row")
            account_id = created.data[0]['id']

        return await activate_fb_account(account_id)
    except Exception as e:
        logger.error(f"Error upserting fb_account '{name}': {e}")
        return None


async def create_task(album_id: int):
    """
    Queue an album for processing.
    """
    supabase = await get_supabase_client()
    try:
        response = await (
            supabase.from_('tasks')
            .insert({
                'album_id': album_id,
                'run_at': datetime.now(timezone.utc).isoformat(),
                'status': 'queued',
            })
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error creating task for album {album_id}: {e}")
        return None

async def get_task(task_id: int):
    """
    Fetch a single task with its album.
    """
    supabase = await get_supabase_client()
    try:
        response = await (
            supabase.from_('tasks')
            .select('*, albums(id, name, album_url)')
            .eq('id', task_id)
            .execute()
        )
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error fetching task {task_id}: {e}")
        return None


async def update_task(task_id: int, fields: dict):
    """
    Update a task, always refreshing updated_at.
    """
    supabase = await get_supabase_client()
    try:
        payload = {**fields, 'updated_at': datetime.now(timezone.utc).isoformat()}
        response = await supabase.from_('tasks').update(payload).eq('id', task_id).execute()
        return response.data[0] if response.data else None
    except Exception as e:
        logger.error(f"Error updating task {task_id}: {e}")
        return None

async def claim_next_task(worker_id: str, lease_minutes: int):
    """
    Claim the oldest due queued task and mark it running.

    The update is guarded on status still being 'queued', so if another worker
    claimed the row between the select and the update, this returns None rather
    than running the same album twice.
    """
    supabase = await get_supabase_client()
    now = datetime.now(timezone.utc)
    try:
        candidates = await (
            supabase.from_('tasks')
            .select('*')
            .eq('status', 'queued')
            .lte('run_at', now.isoformat())
            .order('run_at')
            .limit(1)
            .execute()
        )
        if not candidates.data:
            return None

        task = candidates.data[0]
        claimed = await (
            supabase.from_('tasks')
            .update({
                'status': 'running',
                'worker_id': worker_id,
                'leased_until': (now + timedelta(minutes=lease_minutes)).isoformat(),
                'attempts': task['attempts'] + 1,
                'updated_at': now.isoformat(),
            })
            .eq('id', task['id'])
            .eq('status', 'queued')
            .execute()
        )
        return claimed.data[0] if claimed.data else None
    except Exception as e:
        logger.error(f"Error claiming next task: {e}")
        return None

async def fail_stale_running_tasks(include_leased: bool = False):
    """
    Mark as failed the tasks left running by a backend that stopped mid-job.

    Their in-memory logs died with the process, so they are not retried
    automatically: the admin decides whether to re-run them.

    Args:
        include_leased (bool): If True, also fail tasks whose lease has not
            expired yet. Only safe at startup, where no job can be running.
    """
    supabase = await get_supabase_client()
    now = datetime.now(timezone.utc).isoformat()
    try:
        query = (
            supabase.from_('tasks')
            .update({
                'status': 'failed',
                'last_error': 'Interrupted: the backend stopped while this album was processing.',
                'leased_until': None,
                'updated_at': now,
            })
            .eq('status', 'running')
        )
        if not include_leased:
            query = query.lt('leased_until', now)
        response = await query.execute()
        return response.data if response.data else []
    except Exception as e:
        logger.error(f"Error failing stale running tasks: {e}")
        return []