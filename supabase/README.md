# Supabase setup

The public site and the `/admin/` dashboard use Supabase for persistent storage and authentication.
The browser only uses the project's publishable/anon key; database row-level security (RLS) controls access.
Never put a Supabase `service_role` key in a `PUBLIC_` variable or in browser code.

## 1. Create the project and apply the schema

1. Create a Supabase project.
2. Open **SQL Editor** and run the migration files in order: first `migrations/202612010001_initial_dashboard.sql`, then each later migration (including `202612020001_service_price_ranges.sql`).
3. In **Project Settings → API**, copy the Project URL and publishable key (or legacy anon key).
4. Copy `.env.example` to `.env` and set `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY`.

Restart the Astro dev server after changing `.env`.

## 2. Create the first admin

1. In **Authentication → Users**, create an account for the site owner.
2. Copy that user's UUID.
3. Run this in the SQL Editor, replacing the UUID with the account you created:

```sql
insert into public.profiles (id, role)
values ('00000000-0000-0000-0000-000000000000', 'admin')
on conflict (id) do update set role = 'admin';
```

Only users with an `admin` row can read or change private records. Do not create admin users through a public sign-up form.

## Client portal setup

After running the two existing migrations, also run `migrations/202612030001_client_portal.sql` in the SQL Editor. It creates the portal tables, private file bucket, access policies, and realtime configuration.

The `/portal/` page supports account requests and sign-in. Enable email sign-ups in **Authentication → Settings** if clients should request accounts themselves, and add your site's `/portal/` URL to **Authentication → URL Configuration → Redirect URLs** so email confirmation returns clients to their workspace. New accounts remain pending and cannot see project information until an admin approves them from **Admin → Access requests** and links them to a client record. To invite a client yourself, create or invite their user in **Authentication → Users**, then approve and link their pending account in the admin panel.

In **Admin → Client portal**, choose a project to publish progress updates, add milestones, share a preview URL, upload private files (10 MB maximum), and review client feedback. The preview URL is only shown inside the client's portal; password-protect the preview on its hosting provider if the preview itself must be restricted. Set a milestone to **Review** when it is ready for client approval. Clients can approve it or request changes. Project updates and discussion appear live while clients have the portal open.

After approving an account, assign each project to that same client in **Admin → Projects**; only assigned projects appear in the client's workspace.

## What is stored

- Website enquiries: name, optional business name, email and/or phone, requested service, optional budget, message, consent timestamp and enquiry status.
- Clients, projects, service descriptions, editable KES fee ranges and billing periods.
- Payment tracking records in KES, including amount, status, due date and reference.
- Anonymous page-view counts, page paths and referrer origins. The tracker does not save IP addresses, cookies, full referrer URLs or query strings.

Payment entries are records only; the dashboard does not charge cards or initiate M-Pesa transactions. Do not save card details, passwords, API secrets, KRA PINs or identity documents in notes. Add separate payment/KRA integrations only through their provider's secure, documented flow.

## Deployment

Configure the same two public environment variables in the hosting provider. The Supabase URL and publishable/anon key are safe to expose when RLS is enabled; never expose the service-role key. Check that the migration has run and that the first admin profile exists before sharing the dashboard URL.
