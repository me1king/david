import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

type TrackedEvent = 'page_view' | 'contact_click';

function isDoNotTrackEnabled() {
  return ['1', 'yes'].includes(navigator.doNotTrack?.toLowerCase() ?? '');
}

function shouldTrack() {
  const robots = document.querySelector<HTMLMetaElement>('meta[name="robots"]')?.content.toLowerCase() ?? '';
  const path = window.location.pathname;
  return (
    isSupabaseConfigured &&
    !isDoNotTrackEnabled() &&
    !robots.includes('noindex') &&
    !path.startsWith('/admin') &&
    !path.startsWith('/portal') &&
    !document.querySelector('[data-client-dashboard]')
  );
}

function getReferrerOrigin() {
  if (!document.referrer) return null;
  try {
    return new URL(document.referrer).origin.slice(0, 255);
  } catch {
    return null;
  }
}

async function insertEvent(eventType: TrackedEvent, eventLabel: string | null = null) {
  if (!shouldTrack()) return;
  const { error } = await getSupabaseClient()
    .from('website_analytics_events')
    .insert({
      event_type: eventType,
      event_label: eventLabel,
      page_path: window.location.pathname.slice(0, 200),
      referrer_origin: getReferrerOrigin(),
    });
  if (error) console.error(`Could not record analytics event (${eventType}):`, error.message);
}

if (shouldTrack()) {
  void insertEvent('page_view');
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const contactLink = event.target.closest<HTMLAnchorElement>('[data-analytics-contact="whatsapp"]');
    if (contactLink) void insertEvent('contact_click', 'whatsapp');
  });
}
