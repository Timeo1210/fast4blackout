CREATE OR REPLACE FUNCTION get_faces_from_user_album(
    p_user_id UUID,
    p_album_id INT,
    p_threshold FLOAT
)
RETURNS TABLE (
    face_id INT,
    image_id INT,
    face_height TEXT,
    face_width TEXT,
    face_x TEXT,
    face_y TEXT,
    face_created_at TIMESTAMPTZ,
    minio_key TEXT,
    distance FLOAT
) AS $$
    SELECT 
        f.id AS face_id,
        i.id AS image_id,
        f.facial_area->>'h' AS face_height,
        f.facial_area->>'w' AS face_width,
        f.facial_area->>'x' AS face_x,
        f.facial_area->>'y' AS face_y,
        f.created_at AS face_created_at,
        i.minio_key AS minio_key,
        (f.face_vector <-> u.face_vector) AS distance
    FROM images i
    JOIN images_faces ifa ON ifa.image_id = i.id
    JOIN faces f ON f.id = ifa.face_id
    JOIN public.users u ON u.id = p_user_id
    WHERE i.album_id = p_album_id
      AND (f.face_vector <-> u.face_vector) < p_threshold
    ORDER BY distance ASC;
$$ LANGUAGE sql STABLE;