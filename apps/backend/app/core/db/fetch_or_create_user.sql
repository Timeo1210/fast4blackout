create or replace function fetch_or_create_user(p_id uuid)
returns users
language plpgsql
as $$
declare
  result_user users;
begin
  -- Try to fetch the user
  select * into result_user
  from users
  where id = p_id;

  -- If not found, create it
  if result_user is null then
    insert into users (id)
    values (p_id)
    returning * into result_user;
  end if;

  -- Always return the user
  return result_user;
end;
$$;