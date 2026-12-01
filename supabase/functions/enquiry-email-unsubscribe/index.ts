import { supabaseRest } from '../_shared/backend.ts';

type EdgeRuntime = {
  Deno: {
    serve: (handler: (request: Request) => Promise<Response>) => void;
  };
};

const edgeRuntime = (globalThis as typeof globalThis & EdgeRuntime).Deno;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function htmlResponse(content: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Email preferences</title><body style="font:16px/1.6 system-ui,sans-serif;max-width:36rem;margin:10vh auto;padding:0 1.5rem;color:#20242a">${content}</body></html>`,
    {
      status,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; form-action 'self'; style-src 'unsafe-inline'",
      },
    },
  );
}

edgeRuntime.serve(async (request) => {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return htmlResponse('<h1>Method not allowed</h1>', 405);
  }

  const token = new URL(request.url).searchParams.get('token') ?? '';
  if (!uuidPattern.test(token)) return htmlResponse('<h1>Invalid unsubscribe link</h1>', 400);

  if (request.method === 'GET') {
    return htmlResponse(
      `<h1>Manage email preferences</h1><p>Confirm below if you no longer want project tips and service updates.</p><form method="post" action="?token=${encodeURIComponent(token)}"><button type="submit">Unsubscribe</button></form>`,
    );
  }

  try {
    const response = await supabaseRest(`enquiries?unsubscribe_token=eq.${encodeURIComponent(token)}&select=id`);
    const rows: unknown = await response.json();
    if (!Array.isArray(rows) || rows.length !== 1 || typeof rows[0] !== 'object' || rows[0] === null) {
      return htmlResponse('<h1>Unsubscribe link not found</h1>', 404);
    }
    const enquiryId = (rows[0] as Record<string, unknown>).id;
    if (typeof enquiryId !== 'string' || !uuidPattern.test(enquiryId)) {
      throw new Error('The unsubscribe record has an invalid ID');
    }

    await supabaseRest(`enquiries?id=eq.${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ marketing_unsubscribed_at: new Date().toISOString() }),
    });
    await supabaseRest(
      `enquiry_email_jobs?enquiry_id=eq.${encodeURIComponent(enquiryId)}&template_key=in.(day_7,day_14)&status=in.(pending,processing)`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
        body: JSON.stringify({ status: 'cancelled', locked_at: null }),
      },
    );

    return htmlResponse(
      '<h1>You are unsubscribed</h1><p>You will not receive any further project tips or service updates.</p>',
    );
  } catch (error) {
    console.error('Could not apply email unsubscribe', error instanceof Error ? error.message : 'Unknown error');
    return htmlResponse('<h1>We could not update your preferences</h1><p>Please try again later.</p>', 500);
  }
});
