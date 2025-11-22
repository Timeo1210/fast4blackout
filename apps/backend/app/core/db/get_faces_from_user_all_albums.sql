CREATE OR REPLACE FUNCTION get_faces_from_user_all_albums(
    p_user_id UUID,
    p_limit   INT,
    p_threshold FLOAT DEFAULT NULL
)
RETURNS TABLE (
    face_id INT,
    image_id INT,
    face_height TEXT,
    face_width  TEXT,
    face_x TEXT,
    face_y TEXT,
    face_created_at TIMESTAMPTZ,
    image_url TEXT,
    distance FLOAT
) AS $$
    WITH user_vec AS (
        SELECT face_vector
        FROM public.users
        WHERE id = p_user_id
    ),
    scored AS (
        SELECT 
            f.id AS face_id,
            i.id AS image_id,
            f.facial_area->>'h' AS face_height,
            f.facial_area->>'w' AS face_width,
            f.facial_area->>'x' AS face_x,
            f.facial_area->>'y' AS face_y,
            f.created_at AS face_created_at,
            i.image_url,
            (f.face_vector <-> u.face_vector) AS distance
        FROM images i
        JOIN images_faces ifa ON ifa.image_id = i.id
        JOIN faces f ON f.id = ifa.face_id
        CROSS JOIN user_vec u
    )
    SELECT *
    FROM scored
    WHERE (p_threshold IS NULL OR distance < p_threshold)
    ORDER BY distance ASC
    LIMIT p_limit;
$$ LANGUAGE sql STABLE;