alter table public.enquiries
  add column if not exists marketing_consent_at timestamptz,
  add column if not exists marketing_unsubscribed_at timestamptz,
  add column if not exists unsubscribe_token uuid not null default gen_random_uuid();

create extension if not exists pg_cron;
create extension if not exists pg_net;

create unique index if not exists enquiries_unsubscribe_token_uidx
  on public.enquiries (unsubscribe_token);

create table if not exists public.enquiry_email_jobs (
  id bigint generated always as identity primary key,
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  template_key text not null check (template_key in ('welcome', 'day_7', 'day_14')),
  scheduled_at timestamptz not null default now(),
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'sent', 'failed', 'cancelled')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  locked_at timestamptz,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  unique (enquiry_id, template_key)
);

alter table public.enquiry_email_jobs enable row level security;
revoke all on public.enquiry_email_jobs from anon, authenticated;
grant all on public.enquiry_email_jobs to service_role;
grant select, update on public.enquiries to service_role;

create index if not exists enquiry_email_jobs_due_idx
  on public.enquiry_email_jobs (scheduled_at, id)
  where status in ('pending', 'processing');

create or replace function public.enqueue_enquiry_email_jobs()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if nullif(trim(new.email), '') is null then
    return new;
  end if;

  insert into public.enquiry_email_jobs (enquiry_id, template_key, scheduled_at)
  values (new.id, 'welcome', now())
  on conflict (enquiry_id, template_key) do nothing;

  if new.marketing_consent_at is not null then
    insert into public.enquiry_email_jobs (enquiry_id, template_key, scheduled_at)
    values
      (new.id, 'day_7', now() + interval '7 days'),
      (new.id, 'day_14', now() + interval '14 days')
    on conflict (enquiry_id, template_key) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists enqueue_enquiry_email_jobs on public.enquiries;
create trigger enqueue_enquiry_email_jobs
  after insert on public.enquiries
  for each row execute procedure public.enqueue_enquiry_email_jobs();

revoke all on function public.enqueue_enquiry_email_jobs() from public, anon, authenticated;

create or replace function public.claim_due_enquiry_email_jobs(p_batch_size integer default 20)
returns table (
  job_id bigint,
  template_key text,
  attempt_count integer,
  enquiry_id uuid,
  recipient_email text,
  recipient_name text,
  requested_service text,
  source_service text,
  unsubscribe_token uuid,
  marketing_opted_in boolean
)
language sql
security definer
set search_path = public, pg_temp
as $$
  with claimable as (
    select job.id
    from public.enquiry_email_jobs job
    join public.enquiries enquiry on enquiry.id = job.enquiry_id
    where job.scheduled_at <= now()
      and (
        job.status = 'pending'
        or (
          job.status = 'processing'
          and coalesce(job.locked_at, job.created_at) < now() - interval '20 minutes'
        )
      )
      and (
        job.template_key = 'welcome'
        or (enquiry.marketing_consent_at is not null and enquiry.marketing_unsubscribed_at is null)
      )
    order by job.scheduled_at, job.id
    for update of job skip locked
    limit greatest(1, least(coalesce(p_batch_size, 20), 50))
  ),
  claimed as (
    update public.enquiry_email_jobs job
    set status = 'processing',
        attempt_count = job.attempt_count + 1,
        locked_at = now()
    from claimable
    where job.id = claimable.id
    returning job.id, job.enquiry_id, job.template_key, job.attempt_count
  )
  select
    claimed.id,
    claimed.template_key,
    claimed.attempt_count,
    enquiry.id,
    enquiry.email,
    enquiry.name,
    enquiry.service,
    enquiry.source_service,
    enquiry.unsubscribe_token,
    enquiry.marketing_consent_at is not null and enquiry.marketing_unsubscribed_at is null
  from claimed
  join public.enquiries enquiry on enquiry.id = claimed.enquiry_id;
$$;

revoke all on function public.claim_due_enquiry_email_jobs(integer) from public, anon, authenticated;
grant execute on function public.claim_due_enquiry_email_jobs(integer) to service_role;

revoke insert on public.enquiries from anon, authenticated;
grant insert (name, business_name, email, phone, service, budget, message, source_path, source_service, marketing_consent_at)
  on public.enquiries to anon;
grant insert (
  name,
  business_name,
  email,
  phone,
  service,
  budget,
  message,
  source_path,
  source_service,
  marketing_consent_at,
  status
)
  on public.enquiries to authenticated;
