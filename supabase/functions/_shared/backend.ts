type EdgeEnvironment = {
  Deno?: {
    env?: {
      get: (name: string) => string | undefined;
    };
  };
};

const edgeEnvironment = (globalThis as typeof globalThis & EdgeEnvironment).Deno;

export function getRequiredEnv(name: string) {
  const value = edgeEnvironment?.env?.get(name)?.trim();
  if (!value) throw new Error(`Missing required Edge Function secret: ${name}`);
  return value;
}

export async function supabaseRest(path: string, init: RequestInit = {}) {
  const projectUrl = getRequiredEnv('SUPABASE_URL').replace(/\/+$/, '');
  const serviceRoleKey = getRequiredEnv('SUPABASE_SERVICE_ROLE_KEY');
  const headers = new Headers(init.headers);
  headers.set('apikey', serviceRoleKey);
  headers.set('Authorization', `Bearer ${serviceRoleKey}`);

  const response = await fetch(`${projectUrl}/rest/v1/${path.replace(/^\/+/, '')}`, {
    ...init,
    headers,
  });

  if (!response.ok) throw new Error(`Supabase request failed with status ${response.status}`);
  return response;
}
