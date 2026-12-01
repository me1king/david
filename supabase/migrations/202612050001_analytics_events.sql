alter table public.website_analytics_events
  add column if not exists event_label text;

alter table public.website_analytics_events
  drop constraint if exists website_analytics_events_event_type_check;

alter table public.website_analytics_events
  add constraint website_analytics_events_event_type_check
  check (event_type in ('page_view', 'contact_click'));

alter table public.website_analytics_events
  drop constraint if exists website_analytics_events_event_label_check;

alter table public.website_analytics_events
  add constraint website_analytics_events_event_label_check
  check (
    (event_type = 'page_view' and event_label is null)
    or (event_type = 'contact_click' and event_label = 'whatsapp')
  );

drop policy if exists "Public can add anonymous page views" on public.website_analytics_events;
drop policy if exists "Public can add anonymous analytics events" on public.website_analytics_events;

create policy "Public can add anonymous analytics events"
  on public.website_analytics_events for insert to anon, authenticated
  with check (
    event_type in ('page_view', 'contact_click')
    and length(page_path) between 1 and 200
    and created_at between now() - interval '5 minutes' and now() + interval '5 minutes'
  );

create index if not exists website_analytics_events_type_created_at_idx
  on public.website_analytics_events (event_type, created_at desc);
