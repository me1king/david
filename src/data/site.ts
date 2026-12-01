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
    title: 'Landing pages',
    excerpt: 'A focused one-page site for a business, event or product.',
    minPriceKes: 10000,
    maxPriceKes: 20000,
    billingPeriod: 'one_time',
  },
  {
    title: 'Business websites',
    excerpt: 'A responsive website that explains your business and helps customers reach you.',
    minPriceKes: 20000,
    maxPriceKes: 50000,
    billingPeriod: 'one_time',
  },
  {
    title: 'Portfolio websites',
    excerpt: 'A polished portfolio for creatives, consultants, coaches and freelancers to show their work.',
    minPriceKes: null,
    maxPriceKes: null,
    billingPeriod: 'one_time',
  },
  {
    title: 'CMS & blog websites',
    excerpt: 'An editable website so you can publish posts and update your own content.',
    minPriceKes: 35000,
    maxPriceKes: 70000,
    billingPeriod: 'one_time',
  },
  {
    title: 'Booking websites',
    excerpt: 'Appointment and booking flows for salons, clinics, gyms and service businesses.',
    minPriceKes: 35000,
    maxPriceKes: 70000,
    billingPeriod: 'one_time',
  },
  {
    title: 'E-commerce with M-Pesa',
    excerpt: 'An online shop with products, checkout and M-Pesa integration options.',
    minPriceKes: 60000,
    maxPriceKes: 150000,
    billingPeriod: 'one_time',
  },
  {
    title: 'Custom web apps',
    excerpt: 'A web product or internal tool built around your workflow and requirements.',
    minPriceKes: 80000,
    maxPriceKes: 250000,
    billingPeriod: 'one_time',
  },
  {
    title: 'Monthly maintenance',
    excerpt: 'Updates, backups, hosting help and small changes after launch.',
    minPriceKes: 2000,
    maxPriceKes: 10000,
    billingPeriod: 'monthly',
  },
  {
    title: 'Payments, KRA & analytics',
    excerpt: 'Integration planning for payment providers, KRA-related workflows and business analytics.',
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
