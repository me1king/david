/* Hummingbird handles the mobile menu and FAQ accordion; this file adds page interactions. */

import { Dropdown } from '@hummingbirdui/hummingbird';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* demo links (href="#") shouldn't jump to the top */
document.addEventListener('click', (event) => {
  const link = (event.target as Element).closest('a[href="#"]');
  if (link) event.preventDefault();
});

/* show focus rings only while the keyboard is in use */
window.addEventListener('keydown', (event) => {
  if (event.key === 'Tab' || event.key.startsWith('Arrow')) document.documentElement.classList.add('using-keyboard');
});
window.addEventListener('pointerdown', () => document.documentElement.classList.remove('using-keyboard'));

/* ---------- header menus: open on hover with a mouse (click and keyboard still work) ---------- */
if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const menus = [...document.querySelectorAll<HTMLElement>('[data-hover-dropdown]')].map((wrap) => {
    const toggle = wrap.querySelector<HTMLElement>('[data-bs-toggle="dropdown"]')!;
    return { wrap, toggle, dropdown: Dropdown.getOrCreateInstance(toggle), timer: 0 };
  });
  const isOpen = (toggle: HTMLElement) => toggle.getAttribute('aria-expanded') === 'true';

  /* a click on a menu that hover already opened shouldn't close it again.
   * Bootstrap listens on document in the capture phase, so this guard sits on window. */
  window.addEventListener(
    'click',
    (event) => {
      const menu = menus.find((m) => m.toggle.contains(event.target as Node));
      if (menu && isOpen(menu.toggle) && menu.wrap.matches(':hover')) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true,
  );

  for (const menu of menus) {
    menu.wrap.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(menu.timer);
      menu.timer = window.setTimeout(() => {
        for (const other of menus) if (other !== menu && isOpen(other.toggle)) other.dropdown.hide();
        if (!isOpen(menu.toggle)) menu.dropdown.show();
      }, 60);
    });
    menu.wrap.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'mouse') return;
      clearTimeout(menu.timer);
      menu.timer = window.setTimeout(() => {
        if (isOpen(menu.toggle) && !menu.wrap.querySelector('.dropdown-menu :focus-visible')) menu.dropdown.hide();
      }, 180);
    });
  }
}

/* ---------- reveal on scroll ---------- */
const revealables = document.querySelectorAll<HTMLElement>('[data-reveal]');
if ('IntersectionObserver' in window && !reduceMotion) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px' },
  );
  revealables.forEach((el) => io.observe(el));
} else {
  revealables.forEach((el) => el.classList.add('is-visible'));
}

/* ---------- "How we work" video: load on open, stop on close ---------- */
const videoModal = document.getElementById('video-modal');
const videoFrame = videoModal?.querySelector<HTMLElement>('[data-video-frame]');
if (videoModal && videoFrame) {
  videoModal.addEventListener('show.bs.modal', () => {
    const iframe = document.createElement('iframe');
    iframe.src = videoModal.dataset.video ?? '';
    iframe.title = 'How we work';
    iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    iframe.className = 'size-full';
    videoFrame.replaceChildren(iframe);
  });
  videoModal.addEventListener('hidden.bs.modal', () => videoFrame.replaceChildren());
}

/* ---------- case studies: filter, featured circle, drag to scroll ---------- */
const cases = document.querySelector<HTMLElement>('[data-cases]');
if (cases) {
  const track = cases.querySelector<HTMLElement>('[data-cases-track]')!;
  const items = [...track.querySelectorAll<HTMLElement>('[data-category]')];
  const filters = [...cases.querySelectorAll<HTMLButtonElement>('[data-filter]')];

  const apply = (filter: string) => {
    let first = true;
    for (const item of items) {
      const show = filter === 'all' || item.dataset.category === filter;
      item.hidden = !show;
      item.toggleAttribute('data-featured', show && first);
      if (show) first = false;
    }
    track.scrollTo({ left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  for (const button of filters) {
    button.addEventListener('click', () => {
      filters.forEach((b) => {
        b.classList.toggle('active', b === button);
        b.setAttribute('aria-pressed', String(b === button));
      });
      apply(button.dataset.filter!);
    });
  }
  apply(filters.find((b) => b.classList.contains('active'))?.dataset.filter ?? 'all');

  document.addEventListener('site-content-updated', () => {
    items.splice(0, items.length, ...track.querySelectorAll<HTMLElement>('[data-category]'));
    apply(filters.find((button) => button.classList.contains('active'))?.dataset.filter ?? 'all');
  });

  /* the green "See Details" disc follows the pointer inside the featured circle */
  track.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    const link = (event.target as Element).closest<HTMLElement>('[data-featured] [data-case-link]');
    const cursor = link?.querySelector<HTMLElement>('[data-case-cursor]');
    if (!link || !cursor) return;
    const box = link.getBoundingClientRect();
    cursor.style.left = `${event.clientX - box.left}px`;
    cursor.style.top = `${event.clientY - box.top}px`;
  });
  track.addEventListener('pointerout', (event) => {
    const link = (event.target as Element).closest<HTMLElement>('[data-case-link]');
    if (!link || link.contains(event.relatedTarget as Node)) return;
    link.querySelector<HTMLElement>('[data-case-cursor]')?.style.removeProperty('left');
    link.querySelector<HTMLElement>('[data-case-cursor]')?.style.removeProperty('top');
  });

  /* drag with the mouse (touch scrolls natively) */
  let startX = 0;
  let startScroll = 0;
  let dragged = false;
  track.addEventListener('pointerdown', (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    startX = event.clientX;
    startScroll = track.scrollLeft;
    dragged = false;
    const move = (e: PointerEvent) => {
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5 && !dragged) {
        dragged = true;
        track.style.scrollSnapType = 'none';
        track.style.cursor = 'grabbing';
      }
      if (dragged) track.scrollLeft = startScroll - dx;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      track.style.removeProperty('scroll-snap-type');
      track.style.removeProperty('cursor');
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up, { once: true });
  });
  track.addEventListener('click', (event) => dragged && event.preventDefault(), true);
  track.addEventListener('dragstart', (event) => event.preventDefault());
}

/* ---------- testimonials ---------- */
const testimonials = document.querySelector<HTMLElement>('[data-testimonials]');
if (testimonials) {
  const slides = [...testimonials.querySelectorAll<HTMLElement>('[data-slide]')];
  const current = testimonials.querySelector<HTMLElement>('[data-current]')!;
  let index = 0;
  const show = (next: number) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.toggleAttribute('data-hidden', i !== index);
      if (i === index) slide.removeAttribute('aria-hidden');
      else slide.setAttribute('aria-hidden', 'true');
    });
    current.textContent = String(index + 1).padStart(2, '0');
  };
  testimonials.querySelector('[data-prev]')?.addEventListener('click', () => show(index - 1));
  testimonials.querySelector('[data-next]')?.addEventListener('click', () => show(index + 1));
  testimonials.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
}

/* ---------- footer newsletter (demo: no backend — hook your provider up here) ---------- */
const newsletter = document.querySelector<HTMLFormElement>('[data-newsletter]');
if (newsletter) {
  const status = newsletter.querySelector<HTMLElement>('[data-newsletter-status]')!;
  const email = newsletter.querySelector<HTMLInputElement>('input[type="email"]')!;
  newsletter.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!email.checkValidity()) {
      status.textContent = 'Please enter a valid email address.';
      email.focus();
      return;
    }
    status.textContent = "Thanks! You're on the list.";
    newsletter.reset();
  });
}
