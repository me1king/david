do $$
begin
  if to_regclass('public.website_project_media') is null then
    raise exception 'Apply 202612020002_completed_project_gallery.sql before this migration';
  end if;
end;
$$;

alter table public.projects
  add column if not exists details text not null default '',
  add column if not exists key_features text not null default '',
  add column if not exists technologies text not null default '',
  add column if not exists project_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'projects_project_url_protocol_check'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_project_url_protocol_check
      check (project_url is null or project_url ~* '^https?://');
  end if;
end;
$$;

grant select (details, key_features, technologies, project_url) on public.projects to anon, authenticated;

alter table public.website_project_media
  add column if not exists is_card_preview boolean not null default false;

create unique index if not exists website_project_media_one_card_preview_idx
  on public.website_project_media (project_id)
  where is_card_preview;

create or replace function public.set_website_project_card_preview(p_project_id uuid, p_media_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then
    raise exception 'Only an admin can choose project preview media';
  end if;

  if not exists (
    select 1
    from public.website_project_media
    where id = p_media_id
      and project_id = p_project_id
  ) then
    raise exception 'The selected media does not belong to this project';
  end if;

  update public.website_project_media
  set is_card_preview = false
  where project_id = p_project_id
    and is_card_preview;

  update public.website_project_media
  set is_card_preview = true
  where id = p_media_id;
end;
$$;

revoke all on function public.set_website_project_card_preview(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_website_project_card_preview(uuid, uuid) to authenticated;
