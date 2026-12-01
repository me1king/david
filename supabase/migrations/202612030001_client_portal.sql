alter table public.website_profiles
  add column if not exists client_id uuid references public.clients (id) on delete set null,
  add column if not exists email text,
  add column if not exists full_name text,
  add column if not exists requested_at timestamptz not null default now();

alter table public.website_profiles drop constraint if exists website_profiles_role_check;
alter table public.website_profiles
  add constraint website_profiles_role_check check (role in ('admin', 'pending', 'client'));
alter table public.website_profiles alter column role set default 'pending';

alter table public.projects
  add column if not exists preview_url text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'projects_preview_url_protocol_check'
      and conrelid = 'public.projects'::regclass
  ) then
    alter table public.projects
      add constraint projects_preview_url_protocol_check
      check (preview_url is null or preview_url ~* '^https?://');
  end if;
end;
$$;

create or replace function public.current_client_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select client_id
  from public.website_profiles
  where id = (select auth.uid())
    and role = 'client';
$$;

create or replace function public.can_access_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (select public.is_admin())
    or exists (
      select 1
      from public.projects p
      join public.website_profiles profile on profile.client_id = p.client_id
      where p.id = target_project_id
        and profile.id = (select auth.uid())
        and profile.role = 'client'
    );
$$;

create or replace function public.create_pending_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.website_profiles (id, role, email, full_name)
  values (
    new.id,
    'pending',
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_pending_profile on auth.users;
create trigger create_pending_profile
  after insert on auth.users
  for each row execute procedure public.create_pending_profile();

create table if not exists public.project_updates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 140),
  body text not null check (length(trim(body)) between 2 and 4000),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.project_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 140),
  description text not null default '',
  status text not null default 'planned'
    check (status in ('planned', 'in_progress', 'review', 'completed')),
  due_date date,
  display_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_comments (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  author_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  body text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table if not exists public.milestone_approvals (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  milestone_id uuid not null references public.project_milestones (id) on delete cascade,
  decision text not null check (decision in ('approved', 'changes_requested')),
  note text not null default '',
  submitted_by uuid not null references auth.users (id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 255),
  storage_path text not null unique,
  uploaded_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create or replace function public.touch_project_milestone_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists touch_project_milestone_updated_at on public.project_milestones;
create trigger touch_project_milestone_updated_at
  before update on public.project_milestones
  for each row execute procedure public.touch_project_milestone_updated_at();

alter table public.project_updates enable row level security;
alter table public.project_milestones enable row level security;
alter table public.project_comments enable row level security;
alter table public.milestone_approvals enable row level security;
alter table public.project_files enable row level security;

drop policy if exists "Admins can view their own profile" on public.website_profiles;
drop policy if exists "Users can view their own profile" on public.website_profiles;
create policy "Users can view their own profile"
  on public.website_profiles for select to authenticated
  using (id = (select auth.uid()));
drop policy if exists "Admins can manage profiles" on public.website_profiles;
create policy "Admins can manage profiles"
  on public.website_profiles for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Clients can view assigned projects" on public.projects;
create policy "Clients can view assigned projects"
  on public.projects for select to authenticated
  using (client_id = (select public.current_client_id()));

drop policy if exists "Admins manage project updates" on public.project_updates;
create policy "Admins manage project updates"
  on public.project_updates for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Clients view their project updates" on public.project_updates;
create policy "Clients view their project updates"
  on public.project_updates for select to authenticated
  using ((select public.can_access_project(project_id)));

drop policy if exists "Admins manage project milestones" on public.project_milestones;
create policy "Admins manage project milestones"
  on public.project_milestones for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Clients view their project milestones" on public.project_milestones;
create policy "Clients view their project milestones"
  on public.project_milestones for select to authenticated
  using ((select public.can_access_project(project_id)));

drop policy if exists "Admins manage project comments" on public.project_comments;
create policy "Admins manage project comments"
  on public.project_comments for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Clients view their project comments" on public.project_comments;
create policy "Clients view their project comments"
  on public.project_comments for select to authenticated
  using ((select public.can_access_project(project_id)));
drop policy if exists "Clients can add project comments" on public.project_comments;
create policy "Clients can add project comments"
  on public.project_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (select public.can_access_project(project_id))
  );

drop policy if exists "Admins manage milestone approvals" on public.milestone_approvals;
create policy "Admins manage milestone approvals"
  on public.milestone_approvals for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Clients view their milestone approvals" on public.milestone_approvals;
create policy "Clients view their milestone approvals"
  on public.milestone_approvals for select to authenticated
  using ((select public.can_access_project(project_id)));
drop policy if exists "Clients can submit milestone approvals" on public.milestone_approvals;
create policy "Clients can submit milestone approvals"
  on public.milestone_approvals for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and (select public.current_client_id()) is not null
    and (select public.can_access_project(project_id))
    and exists (
      select 1 from public.project_milestones milestone
      where milestone.id = milestone_id
        and milestone.project_id = public.milestone_approvals.project_id
        and milestone.status = 'review'
    )
  );

drop policy if exists "Admins manage project files" on public.project_files;
create policy "Admins manage project files"
  on public.project_files for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Clients view their project files" on public.project_files;
create policy "Clients view their project files"
  on public.project_files for select to authenticated
  using ((select public.can_access_project(project_id)));

grant select, insert, update, delete on public.website_profiles to authenticated;
grant select, insert, update, delete on public.project_updates, public.project_milestones,
  public.project_comments, public.milestone_approvals, public.project_files to authenticated;
grant select (id, title, status, summary, category, client_id, preview_url, created_at)
  on public.projects to authenticated;

create index if not exists website_profiles_client_id_idx on public.website_profiles (client_id);
create index if not exists project_updates_project_created_idx on public.project_updates (project_id, created_at desc);
create index if not exists project_milestones_project_order_idx on public.project_milestones (project_id, display_order);
create index if not exists project_comments_project_created_idx on public.project_comments (project_id, created_at);
create index if not exists project_files_project_created_idx on public.project_files (project_id, created_at desc);
create index if not exists milestone_approvals_milestone_created_idx on public.milestone_approvals (milestone_id, created_at desc);
create index if not exists milestone_approvals_project_created_idx on public.milestone_approvals (project_id, created_at desc);

insert into storage.buckets (id, name, public, file_size_limit)
values ('client-project-files', 'client-project-files', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists "Admins manage private project storage" on storage.objects;
create policy "Admins manage private project storage"
  on storage.objects for all to authenticated
  using (bucket_id = 'client-project-files' and (select public.is_admin()))
  with check (bucket_id = 'client-project-files' and (select public.is_admin()));
drop policy if exists "Clients download files shared with their projects" on storage.objects;
create policy "Clients download files shared with their projects"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'client-project-files'
    and exists (
      select 1
      from public.project_files file
      where file.storage_path = name
        and (select public.can_access_project(file.project_id))
    )
  );

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_updates'
  ) then
    alter publication supabase_realtime add table public.project_updates;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_milestones'
  ) then
    alter publication supabase_realtime add table public.project_milestones;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_comments'
  ) then
    alter publication supabase_realtime add table public.project_comments;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'milestone_approvals'
  ) then
    alter publication supabase_realtime add table public.milestone_approvals;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'project_files'
  ) then
    alter publication supabase_realtime add table public.project_files;
  end if;
end;
$$;
