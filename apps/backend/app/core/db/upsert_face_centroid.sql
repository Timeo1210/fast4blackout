CREATE OR REPLACE FUNCTION upsert_face_centroid(
    user_id uuid,
    face_vector VECTOR(4096)
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO public.users (id, face_vector)
    VALUES (user_id, face_vector)
    ON CONFLICT (id)
    DO UPDATE SET
        face_vector = (
            SELECT AVG(v)
            FROM (
                VALUES (public.users.face_vector), (EXCLUDED.face_vector)
            ) AS t(v)
        );
END;
$$ LANGUAGE plpgsql;
