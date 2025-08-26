CREATE OR REPLACE FUNCTION upsert_face_centroid_multi(
    p_user_id UUID,
    p_face_ids INTEGER[]
)
RETURNS VOID AS $$
DECLARE
    new_face_vector VECTOR(4096);
BEGIN
    -- Compute the average of all new vectors
    SELECT AVG(v) INTO new_face_vector
    FROM (
        SELECT face_vector AS v
        FROM faces
        WHERE id = ANY(p_face_ids)
    ) AS t(v);
    -- Upsert the user record: if exists, update the face_vector by averaging with new_avg;
    -- if not, insert the new face vector.
    INSERT INTO public.users (id, face_vector)
    VALUES (p_user_id, new_face_vector)
    ON CONFLICT (id)
    DO UPDATE SET 
       face_vector = (
            SELECT AVG(v)
            FROM (
                VALUES (public.users.face_vector), (new_face_vector)
            ) AS t(v)
        );
END;
$$ LANGUAGE plpgsql;
