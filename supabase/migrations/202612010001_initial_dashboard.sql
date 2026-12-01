create table if not exists public.website_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'admin' check (role in ('admin'))
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.website_profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  business_name text,
  email text,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 140),
  slug text not null unique,
  summary text not null default '',
  category text not null default 'web',
  status text not null default 'planning' check (status in ('planning', 'in_progress', 'completed', 'on_hold')),
  client_id uuid references public.clients (id) on delete set null,
  budget_kes numeric(12, 2) check (budget_kes is null or budget_kes >= 0),
  public_visible boolean not null default false,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 120),
  description text not null default '',
  min_price_kes numeric(12, 2) check (min_price_kes is null or min_price_kes >= 0),
  max_price_kes numeric(12, 2) check (max_price_kes is null or max_price_kes >= 0),
  billing_period text not null default 'one_time' check (billing_period in ('one_time', 'monthly', 'custom')),
  starting_price_kes numeric(12, 2) check (starting_price_kes is null or starting_price_kes >= 0),
  constraint services_price_range_check check (
    min_price_kes is null or max_price_kes is null or max_price_kes >= min_price_kes
  ),
  is_active boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  email text check (email is null or length(email) <= 254),
  phone text check (phone is null or length(phone) <= 40),
  business_name text check (business_name is null or length(business_name) <= 160),
  service text check (service is null or length(service) <= 120),
  budget text check (budget is null or length(budget) <= 80),
  message text not null check (length(trim(message)) between 10 and 4000),
  consent_at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'contacted', 'qualified', 'closed')),
  created_at timestamptz not null default now(),
  constraint enquiry_contact_required check (
    nullif(trim(email), '') is not null or nullif(trim(phone), '') is not null
  )
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.clients (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  description text not null check (length(trim(description)) between 2 and 180),
  amount_kes numeric(12, 2) not null check (amount_kes > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'overdue', 'cancelled')),
  due_date date,
  paid_at timestamptz,
  reference text,
  created_at timestamptz not null default now()
);

create table if not exists public.website_analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null default 'page_view' check (event_type = 'page_view'),
  page_path text not null check (length(page_path) between 1 and 200),
  referrer_origin text check (referrer_origin is null or length(referrer_origin) <= 255),
  created_at timestamptz not null default now()
);

alter table public.website_profiles enable row level security;
alter table public.clients enable row level security;
alter table public.projects enable row level security;
alter table public.services enable row level security;
alter table public.enquiries enable row level security;
alter table public.payments enable row level security;
alter table public.website_analytics_events enable row level security;

drop policy if exists "Admins can view their own profile" on public.website_profiles;
create policy "Admins can view their own profile"
  on public.website_profiles for select to authenticated
  using (id = (select auth.uid()));

drop policy if exists "Admins manage clients" on public.clients;
create policy "Admins manage clients"
  on public.clients for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can view published projects" on public.projects;
create policy "Public can view published projects"
  on public.projects for select to anon, authenticated
  using (public_visible or (select public.is_admin()));
drop policy if exists "Admins manage projects" on public.projects;
create policy "Admins manage projects"
  on public.projects for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can view active services" on public.services;
create policy "Public can view active services"
  on public.services for select to anon, authenticated
  using (is_active or (select public.is_admin()));
drop policy if exists "Admins manage services" on public.services;
create policy "Admins manage services"
  on public.services for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can submit enquiries" on public.enquiries;
create policy "Public can submit enquiries"
  on public.enquiries for insert to anon, authenticated
  with check (
    status = 'new'
    and consent_at between now() - interval '5 minutes' and now() + interval '5 minutes'
    and created_at between now() - interval '5 minutes' and now() + interval '5 minutes'
    and length(trim(name)) between 2 and 120
    and length(trim(message)) between 10 and 4000
    and (nullif(trim(email), '') is not null or nullif(trim(phone), '') is not null)
  );
drop policy if exists "Admins read enquiries" on public.enquiries;
create policy "Admins read enquiries"
  on public.enquiries for select to authenticated
  using ((select public.is_admin()));
drop policy if exists "Admins update enquiries" on public.enquiries;
create policy "Admins update enquiries"
  on public.enquiries for update to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));
drop policy if exists "Admins delete enquiries" on public.enquiries;
create policy "Admins delete enquiries"
  on public.enquiries for delete to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins manage payments" on public.payments;
create policy "Admins manage payments"
  on public.payments for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

drop policy if exists "Public can add anonymous page views" on public.website_analytics_events;
create policy "Public can add anonymous page views"
  on public.website_analytics_events for insert to anon, authenticated
  with check (
    event_type = 'page_view'
    and length(page_path) between 1 and 200
    and created_at between now() - interval '5 minutes' and now() + interval '5 minutes'
  );
drop policy if exists "Admins read analytics" on public.website_analytics_events;
create policy "Admins read analytics"
  on public.website_analytics_events for select to authenticated
  using ((select public.is_admin()));

create index if not exists enquiries_created_at_idx on public.enquiries (created_at desc);
create index if not exists projects_display_order_idx on public.projects (display_order, created_at desc);
create index if not exists services_display_order_idx on public.services (display_order, created_at desc);
create index if not exists website_analytics_events_created_at_idx on public.website_analytics_events (created_at desc);
create index if not exists payments_status_idx on public.payments (status);

revoke all on public.website_profiles, public.clients, public.projects, public.services, public.enquiries, public.payments, public.website_analytics_events
  from anon, authenticated;

grant select on public.website_profiles to authenticated;
grant select, insert, update, delete on public.clients to authenticated;
grant select, insert, update, delete on public.projects, public.services to authenticated;
grant select, insert, update, delete on public.enquiries to authenticated;
grant insert on public.enquiries to anon;
grant select, insert, update, delete on public.payments to authenticated;
grant select, insert on public.website_analytics_events to authenticated;
grant insert on public.website_analytics_events to anon;
grant select (title, summary, category, status, display_order, public_visible) on public.projects to anon;
grant select (title, description, min_price_kes, max_price_kes, billing_period, display_order, is_active)
  on public.services to anon;

insert into public.services (title, description, min_price_kes, max_price_kes, billing_period, display_order)
values
  ('Landing pages', 'A focused one-page site for a business, event or product.', 10000, 20000, 'one_time', 1),
  ('Business websites', 'A responsive website that explains your business and helps customers reach you.', 20000, 50000, 'one_time', 2),
  ('Portfolio websites', 'A polished portfolio for creatives, consultants, coaches and freelancers to show their work.', null, null, 'one_time', 3),
  ('CMS & blog websites', 'An editable website so you can publish posts and update your own content.', 35000, 70000, 'one_time', 4),
  ('Booking websites', 'Appointment and booking flows for salons, clinics, gyms and service businesses.', 35000, 70000, 'one_time', 5),
  ('E-commerce with M-Pesa', 'An online shop with products, checkout and M-Pesa integration options.', 60000, 150000, 'one_time', 6),
  ('Custom web apps', 'A web product or internal tool built around your workflow and requirements.', 80000, 250000, 'one_time', 7),
  ('Monthly maintenance', 'Updates, backups, hosting help and small changes after launch.', 2000, 10000, 'monthly', 8),
  ('Payments, KRA & analytics', 'Integration planning for payment providers, KRA-related workflows and business analytics.', null, null, 'custom', 9)
on conflict do nothing;

insert into public.projects (title, slug, summary, category, status, public_visible, display_order)
values
  ('Prayer App', 'prayer-app', 'A mobile experience for daily prayers and devotional habits.', 'apps', 'completed', true, 1),
  ('Divine Mercy App', 'divine-mercy-app', 'A devotional app with guided Divine Mercy prayers and chaplet.', 'apps', 'completed', true, 2),
  ('Online Bar', 'online-bar', 'An online ordering experience for a bar.', 'commerce', 'completed', true, 3),
  ('I Love Letter', 'i-love-letter', 'A simple way to create and share personalized love letters.', 'apps', 'completed', true, 4),
  ('Tennis Social App', 'tennis-social-app', 'A social platform for tennis players to find partners and organize matches.', 'apps', 'in_progress', true, 5),
  ('Ticketing System', 'ticketing-system', 'A platform for selling and managing event tickets.', 'web', 'completed', true, 6)
on conflict (slug) do nothing;
