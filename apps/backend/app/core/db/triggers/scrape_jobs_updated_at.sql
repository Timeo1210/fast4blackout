create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists t_tasks_updated_at on tasks;
create trigger t_tasks_updated_at before update on tasks
for each row execute function set_updated_at();