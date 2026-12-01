alter table public.enquiries
  add column if not exists source_path text,
  add column if not exists source_service text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'enquiries_source_path_length_check'
      and conrelid = 'public.enquiries'::regclass
  ) then
    alter table public.enquiries
      add constraint enquiries_source_path_length_check
      check (source_path is null or length(source_path) <= 200);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'enquiries_source_service_length_check'
      and conrelid = 'public.enquiries'::regclass
  ) then
    alter table public.enquiries
      add constraint enquiries_source_service_length_check
      check (source_service is null or length(source_service) <= 120);
  end if;
end;
$$;
