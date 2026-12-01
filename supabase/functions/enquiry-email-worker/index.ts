import { getRequiredEnv, supabaseRest } from '../_shared/backend.ts';

type EmailTemplate = 'welcome' | 'day_7' | 'day_14';
type EmailJob = {
  job_id: number;
  template_key: EmailTemplate;
  attempt_count: number;
  enquiry_id: string;
  recipient_email: string;
  recipient_name: string;
  requested_service: string | null;
  source_service: string | null;
  unsubscribe_token: string;
  marketing_opted_in: boolean;
};

type EdgeRuntime = {
  Deno: {
    serve: (handler: (request: Request) => Promise<Response>) => void;
  };
};

const edgeRuntime = (globalThis as typeof globalThis & EdgeRuntime).Deno;
const offers = [
  ['Landing pages', '/services/landing-pages/'],
  ['Business websites', '/services/business-websites/'],
  ['Portfolio websites', '/services/portfolio-websites/'],
  ['CMS & blog websites', '/services/cms-blog-websites/'],
  ['Booking websites', '/services/booking-websites/'],
  ['E-commerce with M-Pesa', '/services/ecommerce-mpesa/'],
  ['Custom web apps', '/services/custom-web-apps/'],
  ['Monthly maintenance', '/services/monthly-maintenance/'],
  ['Payments, KRA & analytics', '/services/payments-kra-analytics/'],
] as const;

const serviceTips: Record<string, string> = {
  'Landing pages':
    'Choose one audience and one action for the page. A focused message makes it easier for visitors to know what to do next.',
  'Business websites':
    'Start with the questions customers ask most: what you offer, where you work, and how to contact you.',
  'Portfolio websites': 'Lead with a few relevant projects and explain the result or role behind each one.',
  'CMS & blog websites': 'Plan a small set of useful topics and categories before publishing lots of posts.',
  'Booking websites':
    'Make services, appointment details, opening hours, and the next booking step easy to find on a phone.',
  'E-commerce with M-Pesa':
    'Make product details, delivery information, and payment steps clear before customers reach checkout.',
  'Custom web apps': 'Map the most important user task first, then build the simplest workflow that supports it.',
  'Monthly maintenance':
    'Keep a short list of routine updates, backups, and small fixes so important work does not get missed.',
  'Payments, KRA & analytics':
    'Choose one business question to answer first, then connect only the payment or reporting data needed.',
};

function isEmailJob(value: unknown): value is EmailJob {
  if (typeof value !== 'object' || value === null) return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.job_id === 'number' &&
    (row.template_key === 'welcome' || row.template_key === 'day_7' || row.template_key === 'day_14') &&
    typeof row.attempt_count === 'number' &&
    typeof row.enquiry_id === 'string' &&
    typeof row.recipient_email === 'string' &&
    typeof row.recipient_name === 'string' &&
    (row.requested_service === null || typeof row.requested_service === 'string') &&
    (row.source_service === null || typeof row.source_service === 'string') &&
    typeof row.unsubscribe_token === 'string' &&
    typeof row.marketing_opted_in === 'boolean'
  );
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character]!;
  });
}

function buildOfferLinks(siteUrl: string, currentOffer: string) {
  return offers
    .filter(([name]) => name.toLowerCase() !== currentOffer.toLowerCase())
    .map(([name, path]) => `<li><a href="${siteUrl}${path}">${escapeHtml(name)}</a></li>`)
    .join('');
}

function buildOfferText(siteUrl: string, currentOffer: string) {
  return offers
    .filter(([name]) => name.toLowerCase() !== currentOffer.toLowerCase())
    .map(([name, path]) => `- ${name}: ${siteUrl}${path}`)
    .join('\n');
}

function buildEmail(job: EmailJob, siteUrl: string, unsubscribeUrl: string) {
  const offer = (job.source_service || job.requested_service || 'your project').replace(/[\r\n]/g, ' ').slice(0, 120);
  const safeName = escapeHtml(job.recipient_name);
  const safeOffer = escapeHtml(offer);
  const marketingEmail = job.template_key !== 'welcome' || job.marketing_opted_in;
  let subject = `Thanks for your ${offer} enquiry`;
  let body = `<p>Thanks for getting in touch about ${safeOffer}. I’ve received your project enquiry and will review the details you shared.</p><p>If I need anything else to prepare a useful response, I’ll contact you using the details you provided.</p>`;
  let text = `Thanks for getting in touch about ${offer}. I’ve received your project enquiry and will review the details you shared.`;

  if (job.template_key === 'welcome' && job.marketing_opted_in) {
    body += `<p>I also build landing pages, business websites, online shops, booking websites, portfolios, blogs, custom web apps, and provide ongoing support.</p><ul>${buildOfferLinks(siteUrl, offer)}</ul>`;
    text += `\n\nI also build landing pages, business websites, online shops, booking websites, portfolios, blogs, custom web apps, and provide ongoing support:\n${buildOfferText(siteUrl, offer)}`;
  } else if (job.template_key === 'day_7') {
    const tip =
      serviceTips[offer] ??
      'Start with the main result you want your website or digital product to achieve, then prioritize the features that support it.';
    subject = `A practical tip for your ${offer} project`;
    body = `<p>Here’s one useful place to start with your ${safeOffer} project:</p><p>${escapeHtml(tip)}</p><p>When you’re ready, reply to your original enquiry and we can talk through the next step.</p>`;
    text = `Here’s one useful place to start with your ${offer} project:\n\n${tip}\n\nWhen you’re ready, reply to your original enquiry and we can talk through the next step.`;
  } else if (job.template_key === 'day_14') {
    subject = `More ways I can help your business online`;
    body = `<p>Your ${safeOffer} enquiry is still on my mind. Alongside that service, I can also help with other online projects:</p><ul>${buildOfferLinks(siteUrl, offer)}</ul><p>If one of these would help, reply to your enquiry and tell me what you’re considering.</p>`;
    text = `Your ${offer} enquiry is still on my mind. I can also help with other online projects:\n${buildOfferText(siteUrl, offer)}\n\nIf one of these would help, reply to your enquiry and tell me what you’re considering.`;
  }

  if (marketingEmail) {
    body += `<p style="font-size:12px;color:#667085">You received this because you opted in to project tips and service updates. <a href="${unsubscribeUrl}">Unsubscribe</a>.</p>`;
    text += `\n\nYou received this because you opted in to project tips and service updates. Unsubscribe: ${unsubscribeUrl}`;
  }

  return {
    subject,
    html: `<!doctype html><html><body style="font-family:Arial,sans-serif;line-height:1.6;color:#20242a"><main style="max-width:600px;margin:32px auto;padding:24px"><p>Hi ${safeName},</p>${body}<p><a href="${siteUrl}/">David Maganga</a></p></main></body></html>`,
    text: `Hi ${job.recipient_name},\n\n${text}\n\nDavid Maganga`,
    marketingEmail,
  };
}

async function updateJob(job: EmailJob, payload: Record<string, string | number | null>) {
  await supabaseRest(`enquiry_email_jobs?id=eq.${job.job_id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(payload),
  });
}

async function stillSubscribed(enquiryId: string) {
  const response = await supabaseRest(
    `enquiries?id=eq.${encodeURIComponent(enquiryId)}&select=marketing_consent_at,marketing_unsubscribed_at`,
  );
  const rows: unknown = await response.json();
  if (!Array.isArray(rows) || rows.length !== 1 || typeof rows[0] !== 'object' || rows[0] === null) {
    throw new Error('Could not verify marketing consent for a queued email');
  }
  const row = rows[0] as Record<string, unknown>;
  return typeof row.marketing_consent_at === 'string' && row.marketing_unsubscribed_at === null;
}

async function sendEmail(job: EmailJob) {
  const apiKey = getRequiredEnv('RESEND_API_KEY');
  const from = getRequiredEnv('EMAIL_FROM');
  const replyTo = getRequiredEnv('EMAIL_REPLY_TO');
  const siteUrl = getRequiredEnv('SITE_URL').replace(/\/+$/, '');
  const supabaseUrl = getRequiredEnv('SUPABASE_URL').replace(/\/+$/, '');
  const unsubscribeUrl = `${supabaseUrl}/functions/v1/enquiry-email-unsubscribe?token=${encodeURIComponent(job.unsubscribe_token)}`;
  const email = buildEmail(job, siteUrl, unsubscribeUrl);
  const headers: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': `enquiry-email-${job.job_id}`,
  };

  const messageHeaders = email.marketingEmail
    ? {
        'List-Unsubscribe': `<${unsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      }
    : undefined;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      from,
      reply_to: replyTo,
      to: [job.recipient_email],
      subject: email.subject,
      html: email.html,
      text: email.text,
      headers: messageHeaders,
    }),
  });
  if (!response.ok) throw new Error(`Resend rejected the email with status ${response.status}`);
}

function secureEquals(actual: string, expected: string) {
  if (actual.length !== expected.length) return false;
  let difference = 0;
  for (let index = 0; index < actual.length; index += 1) {
    difference |= actual.charCodeAt(index) ^ expected.charCodeAt(index);
  }
  return difference === 0;
}

edgeRuntime.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  try {
    const expectedSecret = getRequiredEnv('EMAIL_WORKER_SECRET');
    const actualSecret = request.headers.get('x-worker-secret') ?? '';
    if (!secureEquals(actualSecret, expectedSecret)) return new Response('Unauthorized', { status: 401 });

    const response = await supabaseRest('rpc/claim_due_enquiry_email_jobs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_batch_size: 25 }),
    });
    const result: unknown = await response.json();
    if (!Array.isArray(result) || !result.every(isEmailJob)) {
      throw new Error('Supabase returned an invalid email job batch');
    }

    let sent = 0;
    let failed = 0;
    for (const job of result) {
      try {
        const includesMarketing = job.template_key !== 'welcome' || job.marketing_opted_in;
        if (includesMarketing && !(await stillSubscribed(job.enquiry_id))) {
          await updateJob(job, { status: 'cancelled', locked_at: null });
          continue;
        }

        await sendEmail(job);
        await updateJob(job, {
          status: 'sent',
          sent_at: new Date().toISOString(),
          locked_at: null,
          last_error: null,
        });
        sent += 1;
      } catch (error) {
        failed += 1;
        const retryMinutes = Math.min(15 * 2 ** Math.max(job.attempt_count - 1, 0), 360);
        await updateJob(job, {
          status: job.attempt_count >= 5 ? 'failed' : 'pending',
          scheduled_at: new Date(Date.now() + retryMinutes * 60_000).toISOString(),
          locked_at: null,
          last_error: error instanceof Error ? error.message.slice(0, 500) : 'Email delivery failed',
        });
        console.error(`Email job ${job.job_id} failed`, error instanceof Error ? error.message : 'Unknown error');
      }
    }

    const summary = { claimed: result.length, sent, failed };
    return Response.json(summary, { status: failed ? 502 : 200 });
  } catch (error) {
    console.error('Enquiry email worker failed', error instanceof Error ? error.message : 'Unknown error');
    return Response.json({ error: 'Email worker could not process the queue' }, { status: 500 });
  }
});
