import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { projects as staticProjects, services as serviceDefinitions } from '../data/site';
import { url } from '../utils/url';

const servicePaths = new Map(serviceDefinitions.map((service) => [service.title, service.slug]));

type PublicProject = {
  id: string;
  title: string;
  summary: string;
  details: string | null;
  key_features: string | null;
  technologies: string | null;
  project_url: string | null;
  category: string;
  status: string;
};

type PublicProjectMedia = {
  project_id: string;
  storage_path: string;
  media_type: 'image' | 'video';
  alt_text: string;
  display_order: number;
  is_card_preview: boolean;
};

const publicProjects = new Map<string, PublicProject>();
const projectMediaById = new Map<string, PublicProjectMedia[]>();
const projectDetailDialog = document.querySelector<HTMLDialogElement>('[data-project-detail-dialog]');

for (const [index, project] of staticProjects.entries()) {
  publicProjects.set(`static-${index}`, {
    id: `static-${index}`,
    title: project.title,
    summary: project.summary,
    details: null,
    key_features: null,
    technologies: null,
    project_url: null,
    category: project.category,
    status: project.status ? 'in_progress' : 'completed',
  });
}

function projectUrl(value: string | null) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

function showProjectDetails(projectId: string, storage: ReturnType<typeof getSupabaseClient>) {
  const project = publicProjects.get(projectId);
  if (!project || !projectDetailDialog) return;

  const category = document.querySelector<HTMLElement>('[data-project-detail-category]');
  const title = document.querySelector<HTMLElement>('[data-project-detail-title]');
  const summary = document.querySelector<HTMLElement>('[data-project-detail-summary]');
  const description = document.querySelector<HTMLElement>('[data-project-detail-description]');
  const mediaContainer = document.querySelector<HTMLElement>('[data-project-detail-media]');
  const featureSection = document.querySelector<HTMLElement>('[data-project-detail-features-section]');
  const featureList = document.querySelector<HTMLElement>('[data-project-detail-features]');
  const technologiesSection = document.querySelector<HTMLElement>('[data-project-detail-technologies-section]');
  const technologyList = document.querySelector<HTMLElement>('[data-project-detail-technologies]');
  const projectLink = document.querySelector<HTMLAnchorElement>('[data-project-detail-link]');
  if (
    !category ||
    !title ||
    !summary ||
    !description ||
    !mediaContainer ||
    !featureSection ||
    !featureList ||
    !technologiesSection ||
    !technologyList ||
    !projectLink
  ) {
    return;
  }

  category.textContent = `${project.category.replaceAll('_', ' ')} · ${project.status.replaceAll('_', ' ')}`;
  title.textContent = project.title;
  summary.textContent = project.summary;
  description.textContent = project.details ?? '';
  description.hidden = !project.details?.trim();

  mediaContainer.replaceChildren(
    ...(projectMediaById.get(projectId) ?? []).map((media) => {
      const source = storage.storage.from('website-project-gallery').getPublicUrl(media.storage_path).data.publicUrl;
      if (media.media_type === 'video') {
        const video = document.createElement('video');
        video.src = source;
        video.controls = true;
        video.preload = 'metadata';
        video.playsInline = true;
        video.setAttribute('aria-label', media.alt_text);
        video.className = 'aspect-video w-full rounded-2xl bg-black object-cover';
        return video;
      }
      const image = document.createElement('img');
      image.src = source;
      image.alt = media.alt_text;
      image.loading = 'lazy';
      image.className = 'aspect-video w-full rounded-2xl object-cover';
      return image;
    }),
  );

  const features = (project.key_features ?? '')
    .split(/\r?\n/)
    .map((feature) => feature.trim())
    .filter(Boolean);
  featureList.replaceChildren(
    ...features.map((feature) => {
      const item = document.createElement('li');
      item.textContent = feature;
      return item;
    }),
  );
  featureSection.hidden = features.length === 0;

  const technologies = (project.technologies ?? '')
    .split(/[,\n;]/)
    .map((technology) => technology.trim())
    .filter(Boolean);
  technologyList.replaceChildren(
    ...technologies.map((technology) => {
      const item = document.createElement('li');
      item.className = 'list-none rounded-full border border-subtle px-3 py-1 text-sm text-subtle';
      item.textContent = technology;
      return item;
    }),
  );
  technologiesSection.hidden = technologies.length === 0;

  const externalUrl = projectUrl(project.project_url);
  projectLink.href = externalUrl ?? '#';
  projectLink.hidden = !externalUrl;
  projectDetailDialog.showModal();
}

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (target.closest('[data-project-detail-close]')) projectDetailDialog?.close();
  const detailButton = target.closest<HTMLButtonElement>('[data-project-detail]');
  if (detailButton?.dataset.projectDetail && isSupabaseConfigured) {
    showProjectDetails(detailButton.dataset.projectDetail, getSupabaseClient());
  }
});

projectDetailDialog?.addEventListener('click', (event) => {
  if (event.target === projectDetailDialog) projectDetailDialog.close();
});

if (isSupabaseConfigured) {
  const supabase = getSupabaseClient();
  const [projectResult, mediaResult, serviceResult] = await Promise.all([
    supabase
      .from('projects')
      .select('id, title, summary, details, key_features, technologies, project_url, category, status, display_order')
      .eq('public_visible', true)
      .order('display_order'),
    supabase
      .from('website_project_media')
      .select('project_id, storage_path, media_type, alt_text, display_order, is_card_preview')
      .order('display_order'),
    supabase
      .from('services')
      .select('title, description, min_price_kes, max_price_kes, billing_period, display_order')
      .eq('is_active', true)
      .order('display_order'),
  ]);

  const mediaByProject = new Map<string, Array<PublicProjectMedia>>();
  if (mediaResult.error) console.error('Could not load public project media:', mediaResult.error.message);
  else {
    for (const media of mediaResult.data ?? []) {
      const items = mediaByProject.get(media.project_id) ?? [];
      items.push(media);
      mediaByProject.set(media.project_id, items);
      projectMediaById.set(media.project_id, items);
    }
  }

  if (projectResult.error) console.error('Could not load public projects:', projectResult.error.message);
  else {
    for (const project of projectResult.data ?? []) publicProjects.set(project.id, project);
    const list = document.querySelector<HTMLElement>('[data-public-projects]');
    if (list) {
      list.replaceChildren(
        ...(projectResult.data ?? []).map((project, index) => {
          const item = document.createElement('li');
          item.className = 'w-[min(26rem,82vw)] shrink-0 snap-start';
          item.dataset.category = project.category;

          const card = document.createElement('article');
          card.className = 'theme-surface h-full overflow-hidden rounded-3xl border';
          const artwork = document.createElement('div');
          artwork.className =
            'relative flex min-h-[13.5rem] items-end overflow-hidden bg-[radial-gradient(circle_at_75%_30%,rgb(182_255_92/0.25),transparent_36%),linear-gradient(140deg,#1d2530,#101319_70%)] p-6 sm:min-h-[15rem] sm:p-8';
          const projectMedia = mediaByProject.get(project.id) ?? [];
          const cardPreview = projectMedia.find((media) => media.is_card_preview) ?? projectMedia[0];
          if (cardPreview) {
            const previewUrl = supabase.storage.from('website-project-gallery').getPublicUrl(cardPreview.storage_path)
              .data.publicUrl;
            if (cardPreview.media_type === 'video') {
              const video = document.createElement('video');
              video.src = previewUrl;
              video.autoplay = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              video.loop = true;
              video.muted = true;
              video.playsInline = true;
              video.preload = 'metadata';
              video.setAttribute('aria-hidden', 'true');
              video.className = 'absolute inset-0 size-full object-cover';
              artwork.append(video);
            } else {
              const image = document.createElement('img');
              image.src = previewUrl;
              image.alt = '';
              image.loading = 'lazy';
              image.className = 'absolute inset-0 size-full object-cover';
              artwork.append(image);
            }
            const shade = document.createElement('span');
            shade.className = 'pointer-events-none absolute inset-0 bg-black/25';
            shade.setAttribute('aria-hidden', 'true');
            artwork.append(shade);
          }
          const number = document.createElement('span');
          number.className =
            'pointer-events-none absolute -top-8 -right-4 select-none text-[10rem] leading-none font-bold tracking-[-0.12em] text-white/[0.04]';
          number.setAttribute('aria-hidden', 'true');
          number.textContent = String(index + 1).padStart(2, '0');
          const tag = document.createElement('span');
          tag.className =
            'pointer-events-none relative z-10 rounded-full border border-white/20 bg-black/20 px-4 py-2 text-sm font-medium text-white/80';
          tag.textContent = project.status === 'in_progress' ? 'In progress' : project.category;
          artwork.append(number, tag);
          const previewDetailButton = document.createElement('button');
          previewDetailButton.type = 'button';
          previewDetailButton.className = 'absolute inset-0 z-[1] cursor-pointer';
          previewDetailButton.dataset.projectDetail = project.id;
          previewDetailButton.setAttribute('aria-label', `View ${project.title} project details`);
          artwork.append(previewDetailButton);

          const content = document.createElement('div');
          content.className = 'p-6 sm:p-8';
          const title = document.createElement('h3');
          title.className = 'heading mb-3 text-2xl text-default';
          title.textContent = project.title;
          const summary = document.createElement('p');
          summary.className = 'mb-0 leading-[1.7] text-subtle';
          summary.textContent = project.summary;
          const detailButton = document.createElement('button');
          detailButton.type = 'button';
          detailButton.className =
            'mt-5 inline-flex items-center gap-2 font-semibold text-default underline-offset-4 hover:underline focus-visible:underline';
          detailButton.dataset.projectDetail = project.id;
          detailButton.textContent = 'View project details →';
          content.append(title, summary, detailButton);
          card.append(artwork, content);
          item.append(card);
          return item;
        }),
      );
      document.dispatchEvent(new CustomEvent('site-content-updated'));
    }
  }

  if (serviceResult.error) console.error('Could not load public services:', serviceResult.error.message);
  else {
    const grid = document.querySelector<HTMLElement>('[data-public-services]');
    if (grid) {
      grid.replaceChildren(
        ...(serviceResult.data ?? []).map((service, index) => {
          const article = document.createElement('article');
          article.className = 'theme-surface flex flex-col rounded-3xl border p-6 sm:p-8 lg:p-6 xl:p-8';
          const marker = document.createElement('div');
          marker.className = 'size-3.5 rounded-full bg-primary';
          marker.setAttribute('aria-hidden', 'true');
          const title = document.createElement('h3');
          title.className =
            'heading mt-4 mb-0 text-[1.5rem] leading-[1.4] text-default lg:text-[1.375rem] xl:text-[1.75rem]';
          title.textContent = service.title;
          const description = document.createElement('p');
          description.className = 'mt-4 mb-0 text-base leading-[1.6] text-subtle';
          description.textContent = service.description;
          const detailLink = document.createElement('a');
          const serviceSlug = servicePaths.get(service.title);
          detailLink.href = serviceSlug
            ? url(`/services/${serviceSlug}/`)
            : url(`/?service=${encodeURIComponent(service.title)}#contact`);
          detailLink.className = 'mt-5 inline-flex w-fit font-semibold text-default underline-offset-4 hover:underline';
          detailLink.textContent = serviceSlug ? 'See what I offer' : 'Discuss this service';
          const price = document.createElement('p');
          price.className = 'mt-auto mb-0 pt-7 text-sm font-semibold text-primary-text';
          const minimum = service.min_price_kes === null ? null : Number(service.min_price_kes);
          const maximum = service.max_price_kes === null ? null : Number(service.max_price_kes);
          const period = service.billing_period === 'monthly' ? ' / month' : '';
          price.textContent =
            minimum !== null && maximum !== null
              ? `KES ${minimum.toLocaleString('en-KE')}–${maximum.toLocaleString('en-KE')}${period}`
              : minimum !== null
                ? `From KES ${minimum.toLocaleString('en-KE')}${period}`
                : maximum !== null
                  ? `Up to KES ${maximum.toLocaleString('en-KE')}${period}`
                  : 'Request a quote';
          article.append(marker, title, description, detailLink, price);
          article.style.transitionDelay = `${index * 60}ms`;
          return article;
        }),
      );
    }
  }
}
