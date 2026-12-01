alter table public.project_files
  add column if not exists update_id uuid references public.project_updates (id) on delete set null,
  add column if not exists mime_type text,
  add column if not exists file_size_bytes bigint;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'project_files_size_check'
      and conrelid = 'public.project_files'::regclass
  ) then
    alter table public.project_files
      add constraint project_files_size_check
      check (file_size_bytes is null or file_size_bytes between 0 and 52428800);
  end if;
end;
$$;

create index if not exists project_files_update_id_idx
  on public.project_files (update_id);

update storage.buckets
set file_size_limit = 52428800
where id = 'client-project-files';
