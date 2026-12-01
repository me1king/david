import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { services as serviceDefinitions } from '../data/site';
import { url } from '../utils/url';

const servicePaths = new Map(serviceDefinitions.map((service) => [service.title, service.slug]));

if (isSupabaseConfigured) {
  const supabase = getSupabaseClient();
  const [projectResult, mediaResult, serviceResult] = await Promise.all([
    supabase
      .from('projects')
      .select('id, title, summary, category, status, display_order')
      .eq('public_visible', true)
      .order('display_order'),
    supabase
      .from('website_project_media')
      .select('project_id, storage_path, media_type, alt_text, display_order')
      .order('display_order'),
    supabase
      .from('services')
      .select('title, description, min_price_kes, max_price_kes, billing_period, display_order')
      .eq('is_active', true)
      .order('display_order'),
  ]);

  const mediaByProject = new Map<
    string,
    Array<{ storage_path: string; media_type: 'image' | 'video'; alt_text: string }>
  >();
  if (mediaResult.error) console.error('Could not load public project media:', mediaResult.error.message);
  else {
    for (const media of mediaResult.data ?? []) {
      const items = mediaByProject.get(media.project_id) ?? [];
      items.push(media);
      mediaByProject.set(media.project_id, items);
    }
  }

  if (projectResult.error) console.error('Could not load public projects:', projectResult.error.message);
  else {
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
          const number = document.createElement('span');
          number.className =
            'absolute -top-8 -right-4 select-none text-[10rem] leading-none font-bold tracking-[-0.12em] text-white/[0.04]';
          number.setAttribute('aria-hidden', 'true');
          number.textContent = String(index + 1).padStart(2, '0');
          const tag = document.createElement('span');
          tag.className =
            'relative rounded-full border border-white/20 bg-black/20 px-4 py-2 text-sm font-medium text-white/80';
          tag.textContent = project.status === 'in_progress' ? 'In progress' : project.category;
          artwork.append(number, tag);

          const content = document.createElement('div');
          content.className = 'p-6 sm:p-8';
          const projectMedia = mediaByProject.get(project.id) ?? [];
          if (projectMedia.length) {
            const gallery = document.createElement('div');
            gallery.className = 'mb-6 grid gap-3 sm:grid-cols-2';
            for (const media of projectMedia) {
              const mediaUrl = supabase.storage.from('website-project-gallery').getPublicUrl(media.storage_path)
                .data.publicUrl;
              if (media.media_type === 'video') {
                const video = document.createElement('video');
                video.src = mediaUrl;
                video.controls = true;
                video.preload = 'metadata';
                video.playsInline = true;
                video.setAttribute('aria-label', media.alt_text);
                video.className = 'aspect-video w-full rounded-xl bg-black object-cover';
                gallery.append(video);
              } else {
                const image = document.createElement('img');
                image.src = mediaUrl;
                image.alt = media.alt_text;
                image.loading = 'lazy';
                image.className = 'aspect-video w-full rounded-xl object-cover';
                gallery.append(image);
              }
            }
            content.append(gallery);
          }
          const title = document.createElement('h3');
          title.className = 'heading mb-3 text-2xl text-default';
          title.textContent = project.title;
          const summary = document.createElement('p');
          summary.className = 'mb-0 leading-[1.7] text-subtle';
          summary.textContent = project.summary;
          content.append(title, summary);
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
