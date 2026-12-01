# Supabase setup

The public site and the `/admin/` dashboard use Supabase for persistent storage and authentication.
The browser only uses the project's publishable/anon key; database row-level security (RLS) controls access.
Never put a Supabase `service_role` key in a `PUBLIC_` variable or in browser code.

## 1. Create the project and apply the schema

1. Create a Supabase project.
2. Open **SQL Editor** and run the migration files in filename order: `202612010001_initial_dashboard.sql`, `202612020001_service_price_ranges.sql`, `202612020002_completed_project_gallery.sql`, `202612020003_project_details_and_card_preview.sql`, `202612030001_client_portal.sql`, `202612040001_project_media.sql`, `202612050001_analytics_events.sql`, `202612060001_enquiry_attribution.sql`, and `202612070001_enquiry_email_sequence.sql`.
3. In **Project Settings → API**, copy the Project URL and publishable key (or legacy anon key).
4. Copy `.env.example` to `.env` and set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY`.

Restart the Astro dev server after changing `.env`.

The website's auth and analytics tables are named `website_profiles` and `website_analytics_events` to avoid colliding with existing tables. If an earlier attempt failed, use the updated migration files and rerun the full sequence in order; they are safe to rerun. These migrations do not alter or remove existing `public.profiles` or `public.analytics_events` tables. If an older attempt changed row-level security or policies on those tables, inspect those separately before making changes.

## 2. Create the first admin

1. In **Authentication → Users**, create an account for the site owner or send them a password reset if they already exist.
2. Run this in the SQL Editor, replacing the email with the Auth account you created:

```sql
insert into public.website_profiles (id, role, email)
select id, 'admin', email
from auth.users
where lower(email) = lower('site-owner@example.com')
on conflict (id) do update
set role = 'admin', email = excluded.email;
```

Confirm the query inserts or updates one row. If it returns no rows, verify the email in **Authentication → Users**. Only users with an `admin` row in `website_profiles` can read or change private records. The website uses this separate table so it does not overwrite an existing `public.profiles` table or its data. Do not create admin users through a public sign-up form.

## Client portal setup

The `202612030001_client_portal.sql` migration creates the portal tables, private file bucket, access policies, and realtime configuration. `202612040001_project_media.sql` enables media attached to progress updates and raises the private bucket's per-file limit to 50 MB. `202612050001_analytics_events.sql` enables anonymous WhatsApp click events for the analytics dashboard. `202612060001_enquiry_attribution.sql` adds the landing-page and offer fields used to connect enquiries with service-specific pages. `202612070001_enquiry_email_sequence.sql` adds optional marketing consent, a private email queue, and unsubscribe support. The site stores analytics events in `website_analytics_events`, separate from any existing `public.analytics_events` table.

The `202612020002_completed_project_gallery.sql` migration creates a separate `website_project_media` table and `website-project-gallery` bucket for completed portfolio projects, without using the private client-portal media bucket or any existing `public.project_media` table. In **Admin → Projects**, mark a project **Completed**, then choose **Photos / videos** to upload up to 10 JPEG, PNG, WebP or GIF images and MP4/WebM videos per upload (50 MB each). Gallery media is displayed on the public site only when the project is also set to **Show on public website**. Files in the public gallery bucket can be viewed by anyone who has their URL; do not upload private client material there.

The `202612020003_project_details_and_card_preview.sql` migration adds editable project descriptions, key features, technologies and an optional project link. In the project gallery, choose **Use on card** for the photo or video that should appear in the small portfolio card; videos autoplay muted and loop there. Tapping the project card opens its full description, features, technology list, project link and media gallery.

When applying migrations manually, run the complete `202612020002_completed_project_gallery.sql` file before `202612020003_project_details_and_card_preview.sql`. If migration 003 reports that `website_project_media` does not exist, apply 002 first, then rerun the complete 003 file.

The `/portal/` page supports account requests and sign-in. Enable email sign-ups in **Authentication → Settings** if clients should request accounts themselves, and add your site's `/portal/` URL to **Authentication → URL Configuration → Redirect URLs** so email confirmation returns clients to their workspace. New accounts remain pending and cannot see project information until an admin approves them from **Admin → Access requests** and links them to a client record. To invite a client yourself, create or invite their user in **Authentication → Users**, then approve and link their pending account in the admin panel.

In **Admin → Client portal**, choose a project to publish progress updates with up to 10 photos/videos (50 MB each), add milestones, share a preview URL, upload private files (50 MB maximum), and review client feedback. Images and videos appear inline in the client's project timeline. The preview URL is only shown inside the client's portal; password-protect the preview on its hosting provider if the preview itself must be restricted. Set a milestone to **Review** when it is ready for client approval. Clients can approve it or request changes. Project updates and discussion appear live while clients have the portal open.

After approving an account, assign each project to that same client in **Admin → Projects**; only assigned projects appear in the client's workspace.

## Automatic enquiry emails

The required enquiry checkbox only allows a reply about that enquiry. A separate, optional, unchecked checkbox asks permission for project tips and service updates. Every email-address enquiry gets a confirmation email; promotional content and the day-7/day-14 follow-ups are sent only when the optional marketing checkbox was selected. Each marketing email includes an unsubscribe link, and unsubscribing cancels any queued follow-ups. The queue is processed once per minute.

To enable delivery:

1. Verify a sender domain in Resend and create a Resend API key.
2. Install and link the Supabase CLI to this project, then deploy both Edge Functions from the repository root:

   ```sh
   supabase functions deploy enquiry-email-worker --no-verify-jwt
   supabase functions deploy enquiry-email-unsubscribe --no-verify-jwt
   ```

3. In **Supabase → Edge Functions → Secrets**, set `RESEND_API_KEY`, `EMAIL_FROM` (a sender address on the verified domain), `EMAIL_REPLY_TO` (an inbox you monitor), `SITE_URL` (the public site URL), and a strong random `EMAIL_WORKER_SECRET`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to Edge Functions automatically. Never add those server secrets to browser variables or source control.
4. In **Database → Vault**, create two secrets:
   - `enquiry-email-worker-url`: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/enquiry-email-worker`
   - `enquiry-email-worker-secret`: the same value as `EMAIL_WORKER_SECRET`
5. Run this once in the SQL Editor to schedule the worker:

   ```sql
   select cron.unschedule(jobid)
   from cron.job
   where jobname = 'enquiry-email-worker';

   select cron.schedule(
     'enquiry-email-worker',
     '* * * * *',
     $$
       select net.http_post(
         url := (
           select decrypted_secret
           from vault.decrypted_secrets
           where name = 'enquiry-email-worker-url'
         ),
         headers := jsonb_build_object(
           'Content-Type', 'application/json',
           'x-worker-secret', (
             select decrypted_secret
             from vault.decrypted_secrets
             where name = 'enquiry-email-worker-secret'
           )
         ),
         body := '{}'::jsonb
       );
     $$
   );
   ```

Replace `YOUR_PROJECT_REF` with the project reference from the Supabase project URL. The welcome email confirms the enquiry and reflects the service page they came from. For opted-in leads, it also introduces related services; follow-ups on days 7 and 14 provide a service-specific tip and then link to other offers.

## What is stored

- Website enquiries: name, optional business name, email and/or phone, requested service, optional budget, message, contact consent, optional marketing consent and unsubscribe time, enquiry status, and the service landing page and path associated with the submission.
- Clients, projects, service descriptions, editable KES fee ranges and billing periods.
- Payment tracking records in KES, including amount, status, due date and reference.
- Anonymous page views, page paths, referrer origins, and WhatsApp link-click counts. The dashboard also compares successfully saved enquiries with page views and groups enquiries by the service landing page or selected offer; these are directional measures, not unique-visitor conversion rates. Tracking respects Do Not Track, excludes the admin and client portal, and does not create visitor IDs or cookies or save IP addresses, full referrer URLs, or query strings.

Payment entries are records only; the dashboard does not charge cards or initiate M-Pesa transactions. Do not save card details, passwords, API secrets, KRA PINs or identity documents in notes. Add separate payment/KRA integrations only through their provider's secure, documented flow.

## Deployment

Configure the same two public environment variables in the hosting provider. The Supabase URL and publishable/anon key are safe to expose when RLS is enabled; never expose the service-role key. Check that the migration has run and that the first admin profile exists before sharing the dashboard URL.
