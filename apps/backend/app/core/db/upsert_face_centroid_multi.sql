CREATE OR REPLACE FUNCTION upsert_face_centroid_multi(
    p_user_id UUID,
    p_face_ids INTEGER[]
)
RETURNS VOID AS $$
DECLARE
    new_face_vector VECTOR(4096);
BEGIN
    SELECT AVG(v) INTO new_face_vector
    FROM (
        SELECT face_vector AS v
        FROM faces
        WHERE id = ANY(p_face_ids)
    ) AS t(v);

    IF new_face_vector IS NULL THEN
        RAISE EXCEPTION 'No valid face vectors found for provided IDs';
    END IF;

    INSERT INTO public.users (id, face_vector)
    VALUES (p_user_id, new_face_vector)
    ON CONFLICT (id)
    DO UPDATE SET 
      face_vector = CASE
          WHEN public.users.face_vector IS NULL THEN new_face_vector
          ELSE (
            SELECT AVG(v)
            FROM (VALUES (public.users.face_vector), (new_face_vector)) AS t(v)
          )
      END;
END;
$$ LANGUAGE plpgsql;