/** Prefix a public path with the configured `base`, e.g. url('/images/x.png') → '/mac/images/x.png'. */
export const url = (path = '/') => import.meta.env.BASE_URL.replace(/\/$/, '') + '/' + path.replace(/^\//, '');
