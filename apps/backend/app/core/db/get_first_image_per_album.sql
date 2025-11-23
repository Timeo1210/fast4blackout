CREATE OR REPLACE FUNCTION get_first_image_per_album(
  album_ids INTEGER[]
)
RETURNS TABLE (
  id BIGINT,
  album_id INTEGER,
  minio_key TEXT,
  created_at TIMESTAMPTZ
)
LANGUAGE SQL
STABLE
AS $$
  SELECT DISTINCT ON (i.album_id)
    i.id,
    i.album_id,
    i.minio_key,
    i.created_at
  FROM images i
  WHERE i.album_id = ANY (album_ids)
  ORDER BY i.album_id, i.created_at ASC;
$$;
