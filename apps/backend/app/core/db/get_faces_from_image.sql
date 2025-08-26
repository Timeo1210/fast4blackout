CREATE OR REPLACE FUNCTION get_faces_from_image(
    p_image_id INT
)
RETURNS TABLE (
    id INT,
    face_vector VECTOR(4096),
    face_height TEXT,
    face_width TEXT,
    face_x TEXT,
    face_y TEXT,
    created_at TIMESTAMP
) AS $$
    SELECT 
        f.id, 
        f.face_vector, 
        f.facial_area->>'h' AS face_height,
        f.facial_area->>'w' AS face_width,
        f.facial_area->>'x' AS face_x,
        f.facial_area->>'y' AS face_y, 
        f.created_at
    FROM images_faces ifa
        JOIN faces f ON f.id = ifa.face_id
        WHERE ifa.image_id = p_image_id
        ORDER BY f.created_at ASC;
$$ LANGUAGE sql STABLE;