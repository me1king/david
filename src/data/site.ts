import { url } from '../utils/url';

export const site = {
  name: 'David Maganga',
  title: 'David Maganga — Websites & Digital Products',
  description:
    'I build websites and digital products for Kenyan businesses, from portfolios and online shops to booking systems, payments and analytics.',
};

export type NavLink = { label: string; href: string; icon: import('./icons').IconName; desc: string };
export type NavItem = {
  label: string;
  href: string;
  children?: NavLink[];
  promo?: { title: string; text: string; href: string };
};

export const nav: NavItem[] = [
  { label: 'Work', href: '#work' },
  { label: 'Services', href: '#services' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
  { label: 'Client portal', href: url('/portal/') },
];

export const contact = {
  email: 'davidmaganga130@gmail.com',
  phone: '+254 769 345 599',
  whatsapp: 'https://wa.me/254769345599?text=Hi%20David%2C%20I%27d%20like%20to%20book%20a%20project%20asap.',
  github: 'https://github.com/Davi-d-M',
  linkedin: 'https://www.linkedin.com/in/david-maganga-0874482a6',
  location: 'Nairobi, Kenya · Available worldwide',
};

export const categories = [
  { id: 'all', label: 'All projects' },
  { id: 'apps', label: 'Apps' },
  { id: 'commerce', label: 'Commerce' },
  { id: 'web', label: 'Web platforms' },
];

export const projects = [
  {
    title: 'Prayer App',
    type: 'Faith & community',
    summary: 'A mobile experience for daily prayers and devotional habits.',
    category: 'apps',
    accent: '#b6ff5c',
  },
  {
    title: 'Divine Mercy App',
    type: 'Faith & community',
    summary: 'A devotional app with guided Divine Mercy prayers and chaplet.',
    category: 'apps',
    accent: '#91db3f',
  },
  {
    title: 'Online Bar',
    type: 'Online ordering',
    summary: 'An online ordering experience for a bar.',
    category: 'commerce',
    accent: '#c8ec9e',
  },
  {
    title: 'I Love Letter',
    type: 'Personal expression',
    summary: 'A simple way to create and share personalized love letters.',
    category: 'apps',
    accent: '#8cbf56',
  },
  {
    title: 'Tennis Social App',
    type: 'In progress',
    summary: 'A social platform for tennis players to find partners and organize matches.',
    category: 'apps',
    accent: '#b6ff5c',
    status: 'In progress',
  },
  {
    title: 'Ticketing System',
    type: 'Events',
    summary: 'A platform for selling and managing event tickets.',
    category: 'web',
    accent: '#7d9d4e',
  },
];

export const services = [
  {
    slug: 'landing-pages',
    title: 'Landing pages',
    excerpt: 'A focused one-page site for a business, event or product.',
    audience: 'A single campaign, launch, event or offer that needs a clear next step.',
    includes: [
      'A focused message and page structure for your offer.',
      'Mobile-friendly design with clear contact and enquiry actions.',
      'A lightweight page that is easy to share from ads and social media.',
    ],
    minPriceKes: 10000,
    maxPriceKes: 20000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'business-websites',
    title: 'Business websites',
    excerpt: 'A responsive website that explains your business and helps customers reach you.',
    audience: 'Small businesses and service providers that need a professional home online.',
    includes: [
      'Pages for your services, business story, contact details and service area.',
      'Clear enquiry, phone and WhatsApp actions so customers know how to reach you.',
      'A responsive layout, useful search foundations and room to grow.',
    ],
    minPriceKes: 20000,
    maxPriceKes: 50000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'portfolio-websites',
    title: 'Portfolio websites',
    excerpt: 'A polished portfolio for creatives, consultants, coaches and freelancers to show their work.',
    audience: 'Freelancers, consultants, creatives and personal brands.',
    includes: [
      'A considered portfolio for projects, results or past work.',
      'A clear profile and service summary that builds trust.',
      'Contact options that make it easy to start a conversation.',
    ],
    minPriceKes: null,
    maxPriceKes: null,
    billingPeriod: 'one_time',
  },
  {
    slug: 'cms-blog-websites',
    title: 'CMS & blog websites',
    excerpt: 'An editable website so you can publish posts and update your own content.',
    audience: 'Teams that publish news, articles, guides or changing business information.',
    includes: [
      'Editable pages and publishing tools suited to your content.',
      'Organized posts and categories that are easy for visitors to explore.',
      'A handover so your team can make routine content updates.',
    ],
    minPriceKes: 35000,
    maxPriceKes: 70000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'booking-websites',
    title: 'Booking websites',
    excerpt: 'Appointment and booking flows for salons, clinics, gyms and service businesses.',
    audience: 'Salons, clinics, gyms, consultants and appointment-based businesses.',
    includes: [
      'A clear display of services, appointment details and opening information.',
      'A booking request flow or connection to a suitable booking provider.',
      'Mobile-friendly contact options for customers who need help booking.',
    ],
    minPriceKes: 35000,
    maxPriceKes: 70000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'ecommerce-mpesa',
    title: 'E-commerce with M-Pesa',
    excerpt: 'An online shop with products, checkout and M-Pesa integration options.',
    audience: 'Businesses ready to list products and take orders online.',
    includes: [
      'Product pages and a shopping flow matched to your catalogue.',
      'Checkout and payment-provider integration planning, including M-Pesa options.',
      'An order workflow designed around the way your business fulfils purchases.',
    ],
    minPriceKes: 60000,
    maxPriceKes: 150000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'custom-web-apps',
    title: 'Custom web apps',
    excerpt: 'A web product or internal tool built around your workflow and requirements.',
    audience: 'Startups and teams whose work needs more than a standard website.',
    includes: [
      'Discovery to map the people, tasks and problems the app needs to support.',
      'A custom interface and data workflow shaped around your process.',
      'Room for suitable integrations, permissions and future improvements.',
    ],
    minPriceKes: 80000,
    maxPriceKes: 250000,
    billingPeriod: 'one_time',
  },
  {
    slug: 'monthly-maintenance',
    title: 'Monthly maintenance',
    excerpt: 'Updates, backups, hosting help and small changes after launch.',
    audience: 'Businesses that want ongoing help looking after a website they already use.',
    includes: [
      'Agreed routine updates and practical site checks.',
      'Help with small content changes and troubleshooting.',
      'A clear monthly scope based on your site and support needs.',
    ],
    minPriceKes: 2000,
    maxPriceKes: 10000,
    billingPeriod: 'monthly',
  },
  {
    slug: 'payments-kra-analytics',
    title: 'Payments, KRA & analytics',
    excerpt: 'Integration planning for payment providers, KRA-related workflows and business analytics.',
    audience: 'Businesses that need better payment, reporting or digital business workflows.',
    includes: [
      'Planning for suitable payment and reporting integrations.',
      'Help mapping KRA-related digital workflows to appropriate services.',
      'Analytics setup that helps you understand website activity and enquiries.',
    ],
    minPriceKes: null,
    maxPriceKes: null,
    billingPeriod: 'custom',
  },
];

export const faqs = [
  {
    q: 'What kind of businesses do you work with?',
    a: 'I work with small and medium businesses, online sellers, startups, NGOs, schools, churches, SACCOs and personal brands. If you have a clear problem to solve online, let’s talk.',
  },
  {
    q: 'Can you add M-Pesa payments to my website?',
    a: 'Yes. I can plan and build payment integrations such as M-Pesa for the project. The right setup depends on your business, payment provider and account access, so we’ll confirm the details before work begins.',
  },
  {
    q: 'Can I update the website myself?',
    a: 'Yes. If you need to publish posts or change content regularly, I can build an editable CMS into the site and show you how to use it.',
  },
  {
    q: 'How much does a website cost?',
    a: 'Guide prices are listed with each service. The final fee depends on your scope and integrations; I’ll confirm it before work starts. Portfolio sites and custom integrations are quoted to fit the project.',
  },
  {
    q: 'Do you support the site after launch?',
    a: 'Yes. I can help with updates, backups, small changes and other maintenance. We can agree on the level of support that makes sense for your site.',
  },
];

export const footer = {
  about:
    'Websites and digital products for businesses that are ready to do more online. Based in Nairobi, working with clients everywhere.',
};
