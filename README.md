# David Maganga — Website & Digital Product Studio

This is David Maganga's portfolio and client workspace. The public site presents web-development services and selected
projects; the private `/admin/` dashboard manages enquiries, projects, services, clients, payment records and anonymous
website analytics. It is built with [Astro](https://astro.build), [Hummingbird UI](https://hummingbirdui.com) and
[Tailwind CSS](https://tailwindcss.com), with [Supabase](https://supabase.com) for authentication and data storage.

## Features

- **Personal portfolio**: selected app and web projects, services, FAQs, project enquiry form and contact links.
- **Private admin dashboard** at `/admin/`: sign-in, enquiries, projects, services, clients, payment tracking and analytics.
- **Supabase-backed content**: projects and services edited in the dashboard can be shown on the public site.
- **Protected records**: row-level security limits private business data to explicitly approved admins.
- **Privacy-conscious analytics**: anonymous page path counts without IP addresses, cookies or full referrer URLs.
- **Fully responsive**, from phones to wide screens.
- **Fast**: static output, optimized responsive images and small client-side scripts.
- **Interactive**: project category filters, FAQ accordion, scroll reveal and enquiry form.

## Quick start

Requires Node.js 22.23.4+ and pnpm (npm or yarn also work).

```bash
pnpm install
pnpm dev        # http://localhost:4321/
pnpm build      # static site in dist/
pnpm preview    # preview the production build
```

Upload the contents of `dist/` to any static host (Netlify, Vercel, GitHub Pages, S3, your own server …).

## Admin and data setup

The admin UI and website form are ready, but data collection stays disabled until connected to Supabase. Follow
[the Supabase setup guide](./supabase/README.md) to create the database, apply the RLS migration, configure the public
environment variables, and add your first admin account. Never place a service-role key in the browser.

The dashboard records payment status and references only; it does not process M-Pesa or card transactions. KRA
integrations also need a separately configured provider flow—do not store KRA PINs or payment credentials in notes.

## Project structure

```
public/images/           backgrounds, logo, brand logos (served as-is)
src/
  assets/photos/         photos — resized and converted to WebP at build time
  components/            one component per section (Header, Hero, About, CaseStudies, …) + Icon, Logo
  data/site.ts           public profile/contact copy and initial projects/services
  data/icons.ts          SVG icons (Lucide + Font Awesome)
  layouts/Layout.astro   page shell: <head>, header, footer, scripts
  pages/                 index.astro, 404.astro, admin/index.astro
  scripts/                dashboard, enquiry intake, analytics and public content
  styles/global.css      public site theme
  styles/admin.css       private dashboard styles
supabase/
  migrations/            database schema, seed content and row-level security
  README.md              database and admin account setup
```

## Customizing

- **Profile and contact**: edit `src/data/site.ts`.
- **Services and portfolio**: manage them in the dashboard after Supabase is configured.
- **Colors and font**: change the variables in the `@theme` block of `src/styles/global.css`, e.g.
  `--color-primary`, `--text-color-default`, `--background-color-default`, `--font-sans`.
  Every component picks them up.
- **Components**: buttons, dropdowns, accordion and modal are Hummingbird components, re-styled through their
  CSS variables in `global.css`. See the [Hummingbird docs](https://hummingbirdui.com/docs) for all options.
- **Icons**: add an icon's SVG markup to `src/data/icons.ts`, then use `<Icon name="…" />`.
- **Photos**: replace the files in `src/assets/photos/` (keep the names or update the imports in `site.ts`).

## Credits

- Design by Shahab Aslam Paracha
- [Hummingbird UI](https://hummingbirdui.com) — MIT
- [Astro](https://astro.build) — MIT
- [Tailwind CSS](https://tailwindcss.com) — MIT
- [Plus Jakarta Sans](https://fonts.google.com/specimen/Plus+Jakarta+Sans) — SIL Open Font License
- Icons: [Lucide](https://lucide.dev) — ISC, [Font Awesome Free](https://fontawesome.com) — CC BY 4.0
- Photos: [Unsplash](https://unsplash.com) — Unsplash License (photos by Unsplash contributors:
  `1600880292203-757bb62b4baf`, `1522071820081-009f0129c71c`, `1559028012-481c04fa702d`, `1551288049-bebda4e38f71`,
  `1586717791821-3f44a563fa4c`, `1561070791-2526d30994b5`, `1581291518857-4e27b48ff24e`, `1460925895917-afdab827c52f`,
  `1438761681033-6461ffad8d80`, `1494790108377-be9c29b29330`, `1500648767791-00dcc994a43e`,
  `1507003211169-0a1dd7228f2d`, `1534528741775-53994a69daeb`, `1472099645785-5658abf4ff4e`)

Made with ♥ by [ThemeWagon](https://themewagon.com).

## License

MIT — see [LICENSE](LICENSE).
