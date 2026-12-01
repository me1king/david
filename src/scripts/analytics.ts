import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

if (isSupabaseConfigured && navigator.doNotTrack !== '1' && !document.querySelector('[data-client-dashboard]')) {
  const referrerOrigin = document.referrer ? new URL(document.referrer).origin : null;
  const { error } = await getSupabaseClient()
    .from('analytics_events')
    .insert({ page_path: window.location.pathname.slice(0, 200), referrer_origin: referrerOrigin });

  if (error) console.error('Could not record anonymous page view:', error.message);
}
