import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';
import { url } from '../utils/url';

const form = document.querySelector<HTMLFormElement>('[data-enquiry-form]');
if (form) {
  const status = form.querySelector<HTMLElement>('[data-enquiry-status]')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const fallback = document.querySelector<HTMLElement>('[data-enquiry-fallback]');
  const serviceSelect = form.querySelector<HTMLSelectElement>('[name="service"]');
  const sourceServiceInput = form.querySelector<HTMLInputElement>('[name="source_service"]');
  const requestedService = new URLSearchParams(window.location.search).get('service')?.trim().slice(0, 120);

  if (requestedService) {
    if (sourceServiceInput && !sourceServiceInput.value) sourceServiceInput.value = requestedService;
    if (serviceSelect && [...serviceSelect.options].some((option) => option.value === requestedService)) {
      serviceSelect.value = requestedService;
    }
  }

  if (isSupabaseConfigured) {
    form.removeAttribute('hidden');
    if (fallback) fallback.hidden = true;
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.textContent = '';

    if (!isSupabaseConfigured) {
      status.textContent = 'The enquiry form is not active yet. Please try again later.';
      return;
    }

    if (!form.reportValidity()) return;

    const values = new FormData(form);
    if (String(values.get('website') ?? '').trim()) {
      status.textContent = 'Please check the form and try again.';
      return;
    }

    const email = String(values.get('email') ?? '').trim();
    const phone = String(values.get('phone') ?? '').trim();
    if (!email && !phone) {
      status.textContent = 'Please add an email address or phone number so I can reply.';
      return;
    }

    submit.disabled = true;
    submit.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending your enquiry…';
    const { error } = await getSupabaseClient()
      .from('enquiries')
      .insert({
        name: String(values.get('name') ?? '').trim(),
        business_name: String(values.get('business_name') ?? '').trim() || null,
        email: email || null,
        phone: phone || null,
        service: String(values.get('service') ?? '').trim() || null,
        source_path: window.location.pathname.slice(0, 200),
        source_service:
          String(values.get('source_service') ?? '')
            .trim()
            .slice(0, 120) || null,
        marketing_consent_at: email && values.get('marketing_opt_in') === 'on' ? new Date().toISOString() : null,
        budget: String(values.get('budget') ?? '').trim() || null,
        message: String(values.get('message') ?? '').trim(),
      });
    submit.disabled = false;
    submit.removeAttribute('aria-busy');

    if (error) {
      console.error('Could not save project enquiry:', error.message);
      status.textContent = 'Sorry, your enquiry could not be saved. Please try again later.';
      return;
    }

    const offer = String(values.get('source_service') || values.get('service') || '').trim();
    const thankYouUrl = new URL(url('/thank-you/'), window.location.origin);
    if (offer) thankYouUrl.searchParams.set('service', offer);
    window.location.assign(`${thankYouUrl.pathname}${thankYouUrl.search}`);
  });
}
