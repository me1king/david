alter table public.services
  add column if not exists min_price_kes numeric(12, 2),
  add column if not exists max_price_kes numeric(12, 2),
  add column if not exists billing_period text not null default 'one_time';

update public.services
set min_price_kes = starting_price_kes
where min_price_kes is null
  and starting_price_kes is not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'services_min_price_kes_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_min_price_kes_check check (min_price_kes is null or min_price_kes >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'services_max_price_kes_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_max_price_kes_check check (max_price_kes is null or max_price_kes >= 0);
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'services_billing_period_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_billing_period_check check (billing_period in ('one_time', 'monthly', 'custom'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'services_price_range_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_price_range_check
      check (min_price_kes is null or max_price_kes is null or max_price_kes >= min_price_kes);
  end if;
end;
$$;

update public.services
set title = 'E-commerce with M-Pesa'
where title = 'Online shops'
  and not exists (select 1 from public.services where title = 'E-commerce with M-Pesa');

update public.services
set title = 'CMS & blog websites'
where title = 'Bookings & CMS'
  and not exists (select 1 from public.services where title = 'CMS & blog websites');

update public.services
set title = 'Custom web apps'
where title = 'Web apps'
  and not exists (select 1 from public.services where title = 'Custom web apps');

update public.services
set title = 'Payments, KRA & analytics'
where title = 'Integrations & support'
  and not exists (select 1 from public.services where title = 'Payments, KRA & analytics');

update public.services
set min_price_kes = case title
      when 'Landing pages' then 10000
      when 'Business websites' then 20000
      when 'CMS & blog websites' then 35000
      when 'Bookings & CMS' then 35000
      when 'Booking websites' then 35000
      when 'E-commerce with M-Pesa' then 60000
      when 'Custom web apps' then 80000
      when 'Web apps' then 80000
      when 'Monthly maintenance' then 2000
      else min_price_kes
    end,
    max_price_kes = case title
      when 'Landing pages' then 20000
      when 'Business websites' then 50000
      when 'CMS & blog websites' then 70000
      when 'Bookings & CMS' then 70000
      when 'Booking websites' then 70000
      when 'E-commerce with M-Pesa' then 150000
      when 'Custom web apps' then 250000
      when 'Web apps' then 250000
      when 'Monthly maintenance' then 10000
      else max_price_kes
    end,
    billing_period = case
      when title = 'Monthly maintenance' then 'monthly'
      else billing_period
    end
where min_price_kes is null
  and max_price_kes is null;

insert into public.services (title, description, min_price_kes, max_price_kes, billing_period, display_order)
select seed.title, seed.description, seed.min_price_kes, seed.max_price_kes, seed.billing_period, seed.display_order
from (
  values
    ('Landing pages', 'A focused one-page site for a business, event or product.', 10000::numeric, 20000::numeric, 'one_time', 1),
    ('Business websites', 'A responsive website that explains your business and helps customers reach you.', 20000::numeric, 50000::numeric, 'one_time', 2),
    ('Portfolio websites', 'A polished portfolio for creatives, consultants, coaches and freelancers to show their work.', null::numeric, null::numeric, 'one_time', 3),
    ('CMS & blog websites', 'An editable website so you can publish posts and update your own content.', 35000::numeric, 70000::numeric, 'one_time', 4),
    ('Booking websites', 'Appointment and booking flows for salons, clinics, gyms and service businesses.', 35000::numeric, 70000::numeric, 'one_time', 5),
    ('E-commerce with M-Pesa', 'An online shop with products, checkout and M-Pesa integration options.', 60000::numeric, 150000::numeric, 'one_time', 6),
    ('Custom web apps', 'A web product or internal tool built around your workflow and requirements.', 80000::numeric, 250000::numeric, 'one_time', 7),
    ('Monthly maintenance', 'Updates, backups, hosting help and small changes after launch.', 2000::numeric, 10000::numeric, 'monthly', 8),
    ('Payments, KRA & analytics', 'Integration planning for payment providers, KRA-related workflows and business analytics.', null::numeric, null::numeric, 'custom', 9)
) as seed(title, description, min_price_kes, max_price_kes, billing_period, display_order)
where not exists (
  select 1 from public.services existing where existing.title = seed.title
);

grant select (title, description, min_price_kes, max_price_kes, billing_period, display_order, is_active)
  on public.services to anon;
