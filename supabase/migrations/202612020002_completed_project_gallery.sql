create table if not exists public.website_project_media (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  storage_path text not null unique,
  media_type text not null check (media_type in ('image', 'video')),
  mime_type text not null,
  alt_text text not null check (length(trim(alt_text)) between 1 and 300),
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  check (
    (media_type = 'image' and mime_type like 'image/%')
    or (media_type = 'video' and mime_type like 'video/%')
  )
);

alter table public.website_project_media enable row level security;

drop policy if exists "Admins manage completed project media" on public.website_project_media;
create policy "Admins manage completed project media"
  on public.website_project_media for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can view completed project media" on public.website_project_media;
create policy "Public can view completed project media"
  on public.website_project_media for select to anon, authenticated
  using (
    exists (
      select 1
      from public.projects project
      where project.id = project_id
        and project.status = 'completed'
        and project.public_visible
    )
  );

grant select on public.website_project_media to anon, authenticated;
grant insert, update, delete on public.website_project_media to authenticated;
grant select (id) on public.projects to anon;

create index if not exists website_project_media_project_order_idx
  on public.website_project_media (project_id, display_order, created_at);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'website-project-gallery',
  'website-project-gallery',
  true,
  52428800,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = true,
    file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm'];

drop policy if exists "Admins manage completed project gallery objects" on storage.objects;
create policy "Admins manage completed project gallery objects"
  on storage.objects for all to authenticated
  using (bucket_id = 'website-project-gallery' and (select public.is_admin()))
  with check (bucket_id = 'website-project-gallery' and (select public.is_admin()));

drop policy if exists "Public can view published project gallery objects" on storage.objects;
create policy "Public can view published project gallery objects"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'website-project-gallery'
    and exists (
      select 1
      from public.website_project_media media
      join public.projects project on project.id = media.project_id
      where media.storage_path = name
        and project.status = 'completed'
        and project.public_visible
    )
  );
