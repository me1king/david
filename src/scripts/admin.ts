import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

type Resource = 'enquiries' | 'projects' | 'services' | 'clients' | 'payments';
type AdminRecord = { id: string; [key: string]: unknown };
type ProjectMedia = {
  id: string;
  project_id: string;
  storage_path: string;
  media_type: 'image' | 'video';
  mime_type: string;
  alt_text: string;
  display_order: number;
  is_card_preview: boolean;
};
type AnalyticsEvent = {
  id: number;
  event_type: 'page_view' | 'contact_click';
  event_label: string | null;
  page_path: string;
  referrer_origin: string | null;
  created_at: string;
};
type AnalyticsEnquiry = {
  id: string;
  source_path: string | null;
  source_service: string | null;
  service: string | null;
  created_at: string;
};
type Field = {
  key: string;
  label: string;
  type?:
    'text' | 'email' | 'tel' | 'url' | 'number' | 'date' | 'textarea' | 'select' | 'checkbox' | 'client' | 'project';
  required?: boolean;
  options?: Array<{ value: string; label: string }>;
  hint?: string;
};

const resourceMeta: Record<
  Resource,
  { title: string; description: string; primary: string; secondary: string; fields: Field[] }
> = {
  enquiries: {
    title: 'Enquiries',
    description: 'Project requests submitted through your public website.',
    primary: 'name',
    secondary: 'message',
    fields: [
      { key: 'name', label: 'Name', required: true },
      { key: 'business_name', label: 'Business / organization' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone / WhatsApp', type: 'tel' },
      { key: 'service', label: 'Service requested' },
      { key: 'budget', label: 'Budget range' },
      { key: 'message', label: 'Project details', type: 'textarea', required: true },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: [
          { value: 'new', label: 'New' },
          { value: 'contacted', label: 'Contacted' },
          { value: 'qualified', label: 'Qualified' },
          { value: 'closed', label: 'Closed' },
        ],
      },
    ],
  },
  projects: {
    title: 'Projects',
    description: 'Track active work and choose which projects appear on your public site.',
    primary: 'title',
    secondary: 'summary',
    fields: [
      { key: 'title', label: 'Project name', required: true },
      { key: 'slug', label: 'URL slug', hint: 'Used as a short identifier.' },
      { key: 'summary', label: 'Summary', type: 'textarea' },
      {
        key: 'details',
        label: 'Detailed description',
        type: 'textarea',
        hint: 'Explain what the project does, who it helps, and the result.',
      },
      {
        key: 'key_features',
        label: 'Key features',
        type: 'textarea',
        hint: 'Enter one feature per line.',
      },
      {
        key: 'technologies',
        label: 'Technologies / tools',
        hint: 'Separate items with commas, e.g. Astro, Supabase, React Native.',
      },
      {
        key: 'project_url',
        label: 'Project link',
        type: 'url',
        hint: 'Optional; must start with https:// or http://.',
      },
      {
        key: 'category',
        label: 'Category',
        type: 'select',
        options: [
          { value: 'web', label: 'Web platform' },
          { value: 'commerce', label: 'Commerce' },
          { value: 'apps', label: 'App' },
        ],
      },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: [
          { value: 'planning', label: 'Planning' },
          { value: 'in_progress', label: 'In progress' },
          { value: 'completed', label: 'Completed' },
          { value: 'on_hold', label: 'On hold' },
        ],
      },
      { key: 'client_id', label: 'Client', type: 'client' },
      { key: 'budget_kes', label: 'Budget (KES)', type: 'number' },
      { key: 'public_visible', label: 'Show on public website', type: 'checkbox' },
      { key: 'display_order', label: 'Display order', type: 'number' },
    ],
  },
  services: {
    title: 'Services',
    description: 'Manage the services and descriptions shown on your public website.',
    primary: 'title',
    secondary: 'description',
    fields: [
      { key: 'title', label: 'Service name', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'min_price_kes', label: 'Minimum fee (KES)', type: 'number' },
      { key: 'max_price_kes', label: 'Maximum fee (KES)', type: 'number' },
      {
        key: 'billing_period',
        label: 'Billing period',
        type: 'select',
        options: [
          { value: 'one_time', label: 'One-time' },
          { value: 'monthly', label: 'Monthly' },
          { value: 'custom', label: 'Custom quote' },
        ],
      },
      { key: 'is_active', label: 'Show on public website', type: 'checkbox' },
      { key: 'display_order', label: 'Display order', type: 'number' },
    ],
  },
  clients: {
    title: 'Clients',
    description: 'Keep client contact details and working notes together.',
    primary: 'name',
    secondary: 'business_name',
    fields: [
      { key: 'name', label: 'Contact name', required: true },
      { key: 'business_name', label: 'Business / organization' },
      { key: 'email', label: 'Email', type: 'email' },
      { key: 'phone', label: 'Phone / WhatsApp', type: 'tel' },
      { key: 'notes', label: 'Notes', type: 'textarea' },
    ],
  },
  payments: {
    title: 'Payments',
    description: 'Record invoices and payment status in KES. This is a tracker, not a payment processor.',
    primary: 'description',
    secondary: 'amount_kes',
    fields: [
      { key: 'description', label: 'Invoice / payment description', required: true },
      { key: 'client_id', label: 'Client', type: 'client' },
      { key: 'project_id', label: 'Project', type: 'project' },
      { key: 'amount_kes', label: 'Amount (KES)', type: 'number', required: true },
      {
        key: 'status',
        label: 'Status',
        type: 'select',
        options: [
          { value: 'pending', label: 'Pending' },
          { value: 'paid', label: 'Paid' },
          { value: 'overdue', label: 'Overdue' },
          { value: 'cancelled', label: 'Cancelled' },
        ],
      },
      { key: 'due_date', label: 'Due date', type: 'date' },
      { key: 'paid_at', label: 'Paid date', type: 'date' },
      { key: 'reference', label: 'Payment reference' },
    ],
  },
};

const records: Record<Resource, AdminRecord[]> = {
  enquiries: [],
  projects: [],
  services: [],
  clients: [],
  payments: [],
};
let currentView = 'overview';
let currentMediaProjectId = '';
let currentProjectMedia: ProjectMedia[] = [];
let toastTimer = 0;
let analyticsRequest = 0;
const supabase = isSupabaseConfigured ? getSupabaseClient() : null;
const projectMediaBucket = 'website-project-gallery';
const projectMediaLimit = 50 * 1024 * 1024;
const supportedProjectMediaTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
]);

const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector);
const $$ = <T extends Element>(selector: string, root: ParentNode = document) =>
  Array.from(root.querySelectorAll<T>(selector));

function showError(message: string) {
  const alert = $<HTMLElement>('[data-admin-error]');
  if (!alert) return;
  alert.textContent = message;
  alert.hidden = false;
  console.error(message);
}

function clearError() {
  const alert = $<HTMLElement>('[data-admin-error]');
  if (alert) {
    alert.textContent = '';
    alert.hidden = true;
  }
}

function showToast(message: string) {
  const toast = $('[data-toast]');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

function display(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}

function humanize(value: unknown): string {
  return display(value)
    .replaceAll('_', ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: unknown): string {
  if (!value) return '';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

function servicePrice(record: AdminRecord): string {
  const minimum = record.min_price_kes === null ? null : Number(record.min_price_kes);
  const maximum = record.max_price_kes === null ? null : Number(record.max_price_kes);
  const period = record.billing_period === 'monthly' ? ' / month' : '';
  if (minimum === null && maximum === null) return 'Price on request';
  if (minimum !== null && maximum !== null) {
    return `KES ${minimum.toLocaleString('en-KE')}–${maximum.toLocaleString('en-KE')}${period}`;
  }
  return minimum !== null
    ? `From KES ${minimum.toLocaleString('en-KE')}${period}`
    : `Up to KES ${maximum!.toLocaleString('en-KE')}${period}`;
}

function setView(view: string) {
  currentView = view;
  $$('.admin-nav-link').forEach((button) =>
    button.classList.toggle('is-active', button.getAttribute('data-view') === view),
  );
  $$('.admin-panel').forEach((panel) => {
    panel.toggleAttribute('hidden', panel.getAttribute('data-panel') !== view);
  });
  if (view in resourceMeta) {
    const resource = view as Resource;
    const panel = $(`[data-panel="${resource}"]`);
    if (panel) {
      const meta = resourceMeta[resource];
      $('[data-panel-title]', panel)!.textContent = meta.title;
      $('[data-panel-description]', panel)!.textContent = meta.description;
      $('[data-list-heading]', panel)!.textContent = `All ${meta.title.toLowerCase()}`;
      $('[data-list-caption]', panel)!.textContent = `${records[resource].length} saved`;
    }
    renderRecords(resource);
  }
  if (view === 'analytics') {
    const panel = $('[data-panel="analytics"]');
    if (panel) {
      $('[data-panel-title]', panel)!.textContent = 'Analytics';
      $('[data-panel-description]', panel)!.textContent =
        'Understand visits, traffic sources, WhatsApp interest and project enquiries.';
    }
  }
  if (view === 'analytics') renderAnalytics();
}

async function loadResource(resource: Resource) {
  if (!supabase) return;
  let query = supabase.from(resource).select('*');
  query =
    resource === 'projects' || resource === 'services'
      ? query.order('display_order', { ascending: true })
      : query.order('created_at', { ascending: false });
  const { data, error } = await query.limit(500);
  if (error) {
    showError(`Could not load ${resourceMeta[resource].title.toLowerCase()}: ${error.message}`);
    return;
  }
  records[resource] = (data ?? []) as AdminRecord[];
}

async function loadAll() {
  clearError();
  await Promise.all((Object.keys(resourceMeta) as Resource[]).map(loadResource));
  renderOverview();
  setView(currentView);
}

function renderOverview() {
  const newEnquiries = records.enquiries.filter((record) => record.status === 'new');
  const activeProjects = records.projects.filter((record) => record.status === 'in_progress');
  const outstanding = records.payments
    .filter((record) => record.status === 'pending' || record.status === 'overdue')
    .reduce((sum, record) => sum + (Number(record.amount_kes) || 0), 0);

  $('[data-stat="enquiries"]')!.textContent = String(newEnquiries.length);
  $('[data-stat="projects"]')!.textContent = String(activeProjects.length);
  $('[data-stat="clients"]')!.textContent = String(records.clients.length);
  $('[data-stat="payments"]')!.textContent = `KES ${outstanding.toLocaleString('en-KE')}`;
  $('[data-new-enquiry-count]')!.textContent = String(newEnquiries.length);

  const latest = $('[data-recent-enquiries]');
  if (latest) {
    latest.replaceChildren();
    if (!records.enquiries.length) {
      latest.append(emptyMessage('No enquiries yet. New website submissions will appear here.'));
    } else {
      records.enquiries.slice(0, 5).forEach((record) => {
        const row = document.createElement('div');
        row.className = 'admin-recent-item';
        const detail = document.createElement('div');
        const name = document.createElement('strong');
        name.textContent = display(record.name);
        const message = document.createElement('small');
        message.textContent = display(
          record.source_service || record.service || record.business_name || record.message,
        );
        detail.append(name, message);
        const status = document.createElement('span');
        status.className = 'admin-status';
        status.dataset.status = String(record.status ?? '');
        status.textContent = humanize(record.status);
        row.append(detail, status);
        latest.append(row);
      });
    }
  }
  renderAnalytics();
}

function emptyMessage(message: string) {
  const paragraph = document.createElement('p');
  paragraph.className = 'admin-empty';
  paragraph.textContent = message;
  return paragraph;
}

function renderRecords(resource: Resource) {
  const panel = $(`[data-panel="${resource}"]`);
  const list = $('[data-record-list]', panel ?? document);
  if (!list) return;
  const needle = ($<HTMLInputElement>('[data-search]', panel ?? document)?.value ?? '').trim().toLowerCase();
  const filtered = records[resource].filter((record) => JSON.stringify(record).toLowerCase().includes(needle));
  list.replaceChildren();
  if (!filtered.length) {
    list.append(
      emptyMessage(needle ? 'No matching records.' : `No ${resourceMeta[resource].title.toLowerCase()} saved yet.`),
    );
    return;
  }

  for (const record of filtered) {
    const row = document.createElement('article');
    row.className = 'admin-record';
    const main = document.createElement('div');
    main.className = 'admin-record-main';
    const heading = document.createElement('div');
    heading.className = 'admin-record-heading';
    const primary = document.createElement('strong');
    primary.textContent = display(record[resourceMeta[resource].primary]);
    heading.append(primary);
    if (resource !== 'clients' && resource !== 'services') {
      const status = document.createElement('span');
      status.className = 'admin-status';
      status.dataset.status = String(record.status ?? '');
      status.textContent = humanize(record.status);
      heading.append(status);
    }
    main.append(heading);

    const secondary = record[resourceMeta[resource].secondary];
    if (secondary) {
      const description = document.createElement('p');
      description.textContent =
        resource === 'payments' ? `KES ${Number(secondary).toLocaleString('en-KE')}` : display(secondary);
      main.append(description);
    }
    const metadata = document.createElement('div');
    metadata.className = 'admin-record-meta';
    const detailValues: string[] = [];
    if (resource === 'enquiries') {
      detailValues.push(
        String(record.business_name || 'Individual'),
        String(record.email || record.phone || ''),
        record.source_service
          ? `From ${String(record.source_service)}`
          : record.source_path
            ? `Page ${record.source_path}`
            : 'Source not captured',
        record.marketing_unsubscribed_at
          ? 'Email tips: unsubscribed'
          : record.marketing_consent_at
            ? 'Email tips: opted in'
            : 'Email tips: not opted in',
        formatDate(record.created_at),
      );
    } else if (resource === 'projects') {
      detailValues.push(
        humanize(record.category),
        String(record.client_id ? clientName(record.client_id) : 'No client'),
        record.public_visible ? 'Public' : 'Private',
      );
    } else if (resource === 'services') {
      detailValues.push(servicePrice(record), record.is_active ? 'Public' : 'Hidden');
    } else if (resource === 'clients') {
      detailValues.push(
        String(record.business_name || ''),
        String(record.email || ''),
        String(record.phone || ''),
        formatDate(record.created_at),
      );
    } else {
      detailValues.push(
        String(record.client_id ? clientName(record.client_id) : 'No client'),
        String(record.project_id ? projectName(record.project_id) : 'No project'),
        record.due_date ? `Due ${formatDate(record.due_date)}` : '',
      );
    }
    detailValues.filter(Boolean).forEach((value) => {
      const span = document.createElement('span');
      span.textContent = value;
      metadata.append(span);
    });
    main.append(metadata);

    const actions = document.createElement('div');
    actions.className = 'admin-record-actions';
    if (resource === 'enquiries') {
      const status = document.createElement('select');
      status.className = 'admin-status-select';
      status.setAttribute('aria-label', `Update status for ${display(record.name)}`);
      status.dataset.statusId = record.id;
      for (const option of resourceMeta.enquiries.fields.find((field) => field.key === 'status')!.options!) {
        const element = document.createElement('option');
        element.value = option.value;
        element.textContent = option.label;
        element.selected = record.status === option.value;
        status.append(element);
      }
      actions.append(status);
    }
    if (resource === 'projects' && record.status === 'completed') {
      const media = document.createElement('button');
      media.type = 'button';
      media.className = 'admin-icon-button';
      media.textContent = 'Photos / videos';
      media.setAttribute('aria-label', `Manage photos and videos for ${display(record.title)}`);
      media.dataset.projectMediaId = record.id;
      actions.append(media);
    }
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'admin-icon-button';
    edit.textContent = 'Edit';
    edit.setAttribute('aria-label', `Edit ${display(record[resourceMeta[resource].primary])}`);
    edit.dataset.editId = record.id;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'admin-icon-button';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `Delete ${display(record[resourceMeta[resource].primary])}`);
    remove.dataset.deleteId = record.id;
    actions.append(edit, remove);
    row.append(main, actions);
    list.append(row);
  }
}

function projectMediaPath(projectId: string, file: File) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120) || 'media';
  return `${projectId}/${crypto.randomUUID()}-${safeName}`;
}

function setProjectMediaStatus(message: string) {
  const status = $('[data-project-media-status]');
  if (status) status.textContent = message;
}

async function loadProjectMedia(projectId: string) {
  const list = $('[data-project-media-list]');
  if (!supabase || !list) return;
  list.replaceChildren(emptyMessage('Loading project media…'));
  const { data, error } = await supabase
    .from('website_project_media')
    .select('id, project_id, storage_path, media_type, mime_type, alt_text, display_order, is_card_preview')
    .eq('project_id', projectId)
    .order('display_order')
    .order('created_at');
  if (projectId !== currentMediaProjectId) return;
  if (error) {
    list.replaceChildren(emptyMessage(`Could not load project media: ${error.message}`));
    setProjectMediaStatus(`Could not load project media: ${error.message}`);
    return;
  }

  currentProjectMedia = (data ?? []) as ProjectMedia[];
  list.replaceChildren();
  if (!currentProjectMedia.length) {
    list.append(emptyMessage('No photos or videos added yet.'));
    return;
  }

  for (const media of currentProjectMedia) {
    const row = document.createElement('article');
    row.className = 'admin-record';
    const main = document.createElement('div');
    main.className = 'admin-record-main';
    const title = document.createElement('strong');
    title.textContent = media.alt_text;
    const details = document.createElement('small');
    details.textContent = `${media.media_type === 'image' ? 'Photo' : 'Video'} · ${media.mime_type}`;
    main.append(title, details);

    const actions = document.createElement('div');
    actions.className = 'admin-record-actions';
    const open = document.createElement('a');
    open.className = 'admin-icon-button';
    open.textContent = 'Open';
    open.target = '_blank';
    open.rel = 'noopener noreferrer';
    open.setAttribute('aria-label', `Open ${media.alt_text} in a new tab`);
    open.href = supabase.storage.from(projectMediaBucket).getPublicUrl(media.storage_path).data.publicUrl;
    if (media.is_card_preview) {
      const selected = document.createElement('span');
      selected.className = 'admin-status';
      selected.textContent = 'Card preview';
      actions.append(selected);
    } else {
      const preview = document.createElement('button');
      preview.type = 'button';
      preview.className = 'admin-icon-button';
      preview.textContent = 'Use on card';
      preview.setAttribute('aria-label', `Use ${media.alt_text} as the project card preview`);
      preview.dataset.projectMediaPreview = media.id;
      actions.append(preview);
    }
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'admin-icon-button';
    remove.textContent = 'Delete';
    remove.setAttribute('aria-label', `Delete ${media.alt_text}`);
    remove.dataset.projectMediaDelete = media.id;
    actions.append(open, remove);
    row.append(main, actions);
    list.append(row);
  }
}

async function setProjectCardPreview(id: string) {
  if (!supabase || !currentMediaProjectId) return;
  const { error } = await supabase.rpc('set_website_project_card_preview', {
    p_project_id: currentMediaProjectId,
    p_media_id: id,
  });
  if (error) {
    setProjectMediaStatus(`Could not set the card preview: ${error.message}`);
    return;
  }
  setProjectMediaStatus('Project card preview updated.');
  await loadProjectMedia(currentMediaProjectId);
}

async function openProjectMedia(projectId: string) {
  const project = records.projects.find((item) => item.id === projectId);
  const dialog = $<HTMLDialogElement>('[data-project-media-dialog]');
  const form = $<HTMLFormElement>('[data-project-media-form]');
  if (!project || project.status !== 'completed' || !dialog || !form) return;
  currentMediaProjectId = projectId;
  currentProjectMedia = [];
  form.reset();
  setProjectMediaStatus('');
  $('[data-project-media-title]')!.textContent = `Photos & videos — ${display(project.title)}`;
  dialog.showModal();
  await loadProjectMedia(projectId);
}

async function uploadProjectMedia(event: SubmitEvent) {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const input = form.elements.namedItem('media') as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  const project = records.projects.find((item) => item.id === currentMediaProjectId);
  const submit = $<HTMLButtonElement>('button[type="submit"]', form);
  if (!supabase || !project || project.status !== 'completed' || !submit) {
    setProjectMediaStatus('Choose a completed project first.');
    return;
  }
  if (!files.length || files.length > 10) {
    setProjectMediaStatus('Choose between 1 and 10 photos or videos.');
    return;
  }
  const invalidFile = files.find(
    (file) => !supportedProjectMediaTypes.has(file.type) || file.size <= 0 || file.size > projectMediaLimit,
  );
  if (invalidFile) {
    setProjectMediaStatus(`${invalidFile.name} must be a JPEG, PNG, WebP, GIF, MP4 or WebM file no larger than 50 MB.`);
    return;
  }

  submit.disabled = true;
  const uploadedPaths: string[] = [];
  const mediaRows: Omit<ProjectMedia, 'id'>[] = [];
  const hasCardPreview = currentProjectMedia.some((media) => media.is_card_preview);
  for (const [index, file] of files.entries()) {
    setProjectMediaStatus(`Uploading ${index + 1} of ${files.length}…`);
    const path = projectMediaPath(currentMediaProjectId, file);
    const { error } = await supabase.storage.from(projectMediaBucket).upload(path, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) {
      const { error: cleanupError } = await supabase.storage.from(projectMediaBucket).remove(uploadedPaths);
      submit.disabled = false;
      setProjectMediaStatus(
        cleanupError
          ? `Upload failed: ${error.message}. Cleanup also failed: ${cleanupError.message}.`
          : `Upload failed: ${error.message}. Previously uploaded files were removed.`,
      );
      return;
    }
    uploadedPaths.push(path);
    mediaRows.push({
      project_id: currentMediaProjectId,
      storage_path: path,
      media_type: file.type.startsWith('image/') ? 'image' : 'video',
      mime_type: file.type,
      alt_text: `${String(project.title)} — ${file.name}`.slice(0, 300),
      display_order: currentProjectMedia.length + index,
      is_card_preview: !hasCardPreview && index === 0,
    });
  }

  const { error } = await supabase.from('website_project_media').insert(mediaRows);
  if (error) {
    const { error: cleanupError } = await supabase.storage.from(projectMediaBucket).remove(uploadedPaths);
    submit.disabled = false;
    setProjectMediaStatus(
      cleanupError
        ? `Media uploaded but could not be saved: ${error.message}. Cleanup also failed: ${cleanupError.message}.`
        : `Could not save media: ${error.message}. Uploaded files were removed.`,
    );
    return;
  }

  submit.disabled = false;
  form.reset();
  setProjectMediaStatus(`${files.length} ${files.length === 1 ? 'file' : 'files'} added to the project gallery.`);
  await loadProjectMedia(currentMediaProjectId);
}

async function deleteProjectMedia(id: string) {
  const media = currentProjectMedia.find((item) => item.id === id);
  if (!supabase || !media || !window.confirm(`Delete "${media.alt_text}" from this project?`)) return;
  const { error: storageError } = await supabase.storage.from(projectMediaBucket).remove([media.storage_path]);
  if (storageError) {
    setProjectMediaStatus(`Could not delete the media file: ${storageError.message}`);
    return;
  }
  const { error } = await supabase
    .from('website_project_media')
    .delete()
    .eq('id', media.id)
    .eq('project_id', currentMediaProjectId);
  if (error) {
    setProjectMediaStatus(`File removed, but its gallery record could not be deleted: ${error.message}`);
    return;
  }
  setProjectMediaStatus('Media deleted.');
  await loadProjectMedia(currentMediaProjectId);
}

function clientName(id: unknown) {
  return display(records.clients.find((client) => client.id === id)?.name);
}

function projectName(id: unknown) {
  return display(records.projects.find((project) => project.id === id)?.title);
}

async function renderAnalytics() {
  const request = ++analyticsRequest;
  const periodSelect = $('[data-analytics-period]') as HTMLSelectElement | null;
  const selectedDays = [7, 30, 90].includes(Number(periodSelect?.value)) ? Number(periodSelect?.value) : 30;
  if (!supabase) {
    showAnalyticsUnavailable('Connect Supabase to start collecting and viewing analytics.');
    return;
  }

  const dayMilliseconds = 24 * 60 * 60 * 1000;
  const now = new Date();
  const periodStart = new Date(now.getTime() - selectedDays * dayMilliseconds);
  const sevenDayStart = new Date(now.getTime() - 7 * dayMilliseconds);
  const pageSize = 1000;
  const events: AnalyticsEvent[] = [];
  let offset = 0;
  while (true) {
    const { data, error } = await supabase
      .from('website_analytics_events')
      .select('id, event_type, event_label, page_path, referrer_origin, created_at')
      .gte('created_at', periodStart.toISOString())
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (error) {
      if (request === analyticsRequest) {
        showError(`Could not load analytics: ${error.message}`);
        showAnalyticsUnavailable('Analytics could not be loaded. Check the Supabase connection and migrations.');
      }
      return;
    }
    const page = data ?? [];
    events.push(...page);
    if (page.length < pageSize) break;
    offset += page.length;
  }

  const enquiries: AnalyticsEnquiry[] = [];
  let enquiryOffset = 0;
  while (true) {
    const { data, error } = await supabase
      .from('enquiries')
      .select('id, source_path, source_service, service, created_at')
      .gte('created_at', periodStart.toISOString())
      .order('id', { ascending: true })
      .range(enquiryOffset, enquiryOffset + pageSize - 1);
    if (error) {
      if (request === analyticsRequest) {
        showError(`Could not load enquiry conversion data: ${error.message}`);
        showAnalyticsUnavailable(
          'Enquiry conversion data could not be loaded. Check admin permissions and migrations.',
        );
      }
      return;
    }
    const page = data ?? [];
    enquiries.push(...page);
    if (page.length < pageSize) break;
    enquiryOffset += page.length;
  }
  if (request !== analyticsRequest) return;

  const periodEnquiries = enquiries.length;
  const inPeriod = events.filter((event) => new Date(event.created_at) >= periodStart);
  const pageViews = inPeriod.filter((event) => event.event_type === 'page_view');
  const recentPageViews = events.filter(
    (event) => event.event_type === 'page_view' && new Date(event.created_at) >= sevenDayStart,
  );
  const whatsappClicks = inPeriod.filter(
    (event) => event.event_type === 'contact_click' && event.event_label === 'whatsapp',
  ).length;

  const overviewTotal = $('[data-page-views]');
  if (overviewTotal) overviewTotal.textContent = recentPageViews.length.toLocaleString('en-KE');
  renderAnalyticsRows(
    $('[data-top-pages]'),
    countBy(recentPageViews, (event) => event.page_path),
    'No page views recorded during the last 7 days.',
    'Page path',
    'view',
  );

  const viewsElement = $('[data-analytics-page-views]');
  const enquiriesElement = $('[data-analytics-enquiries]');
  const rateElement = $('[data-analytics-rate]');
  const clicksElement = $('[data-analytics-contact-clicks]');
  if (viewsElement) viewsElement.textContent = pageViews.length.toLocaleString('en-KE');
  if (enquiriesElement) enquiriesElement.textContent = periodEnquiries.toLocaleString('en-KE');
  if (rateElement) {
    rateElement.textContent = pageViews.length ? `${((periodEnquiries / pageViews.length) * 100).toFixed(1)}%` : '—';
  }
  if (clicksElement) clicksElement.textContent = whatsappClicks.toLocaleString('en-KE');
  renderAnalyticsTrend(recentPageViews);
  renderAnalyticsRows(
    $('[data-analytics-pages]'),
    countBy(pageViews, (event) => event.page_path),
    `No page views recorded during the last ${selectedDays} days.`,
    'Page path',
    'view',
  );
  renderAnalyticsRows(
    $('[data-analytics-referrers]'),
    countBy(pageViews, (event) => event.referrer_origin ?? 'Direct / no referrer'),
    `No traffic sources recorded during the last ${selectedDays} days.`,
    'Referrer origin',
    'view',
  );
  renderAnalyticsRows(
    $('[data-analytics-leads]'),
    countBy(
      enquiries,
      (enquiry) =>
        enquiry.source_service ||
        (enquiry.service ? `Selected interest: ${enquiry.service}` : 'Main site / source not tagged'),
    ),
    `No enquiries recorded during the last ${selectedDays} days.`,
    'Offer landing page or selected service',
    'lead',
  );
  const updated = $('[data-analytics-updated]');
  if (updated)
    updated.textContent = `Updated ${now.toLocaleTimeString('en-KE', { hour: 'numeric', minute: '2-digit' })}`;
}

function showAnalyticsUnavailable(message: string) {
  const overviewTotal = $('[data-page-views]');
  if (overviewTotal) overviewTotal.textContent = '—';
  for (const selector of [
    '[data-top-pages]',
    '[data-analytics-trend]',
    '[data-analytics-pages]',
    '[data-analytics-referrers]',
    '[data-analytics-leads]',
  ]) {
    const element = $(selector);
    element?.replaceChildren(emptyMessage(message));
  }
  for (const selector of [
    '[data-analytics-page-views]',
    '[data-analytics-enquiries]',
    '[data-analytics-rate]',
    '[data-analytics-contact-clicks]',
  ]) {
    const element = $(selector);
    if (element) element.textContent = '—';
  }
  const updated = $('[data-analytics-updated]');
  if (updated) updated.textContent = '';
}

function countBy<T>(events: T[], getKey: (event: T) => string) {
  const counts = new Map<string, number>();
  for (const event of events) {
    const key = getKey(event);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

function renderAnalyticsRows(
  container: Element | null,
  rows: Array<[string, number]>,
  emptyText: string,
  description: string,
  unit: string,
) {
  if (!container) return;
  container.replaceChildren();
  if (!rows.length) container.append(emptyMessage(emptyText));
  rows.slice(0, 10).forEach(([label, count]) => container.append(createPageRow(label, count, description, unit)));
}

function renderAnalyticsTrend(events: AnalyticsEvent[]) {
  const container = $('[data-analytics-trend]');
  if (!container) return;
  container.replaceChildren();
  const counts = new Map<string, number>();
  for (const event of events) {
    const day = new Date(event.created_at).toISOString().slice(0, 10);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getTime() - (6 - index) * 24 * 60 * 60 * 1000);
    return { date, key: date.toISOString().slice(0, 10), count: 0 };
  });
  for (const day of days) day.count = counts.get(day.key) ?? 0;
  const maximum = Math.max(1, ...days.map((day) => day.count));
  const chart = document.createElement('ol');
  chart.className = 'admin-analytics-trend';
  chart.setAttribute('aria-label', 'Daily page views for the last seven days');
  for (const day of days) {
    const item = document.createElement('li');
    item.className = 'admin-analytics-day';
    const count = document.createElement('span');
    count.className = 'admin-analytics-day-count';
    count.textContent = day.count.toLocaleString('en-KE');
    const track = document.createElement('span');
    track.className = 'admin-analytics-bar-track';
    track.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('span');
    bar.className = 'admin-analytics-bar';
    bar.style.height = `${day.count ? Math.max(8, (day.count / maximum) * 100) : 2}%`;
    track.append(bar);
    const label = document.createElement('span');
    label.textContent = new Intl.DateTimeFormat('en-KE', {
      weekday: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(day.date);
    item.append(count, track, label);
    chart.append(item);
  }
  container.append(chart);
}

function createPageRow(path: string, count: number, description = 'Page path', unit = 'view') {
  const row = document.createElement('div');
  row.className = 'admin-page-row';
  const detail = document.createElement('div');
  const name = document.createElement('strong');
  name.textContent = path;
  const caption = document.createElement('small');
  caption.textContent = description;
  detail.append(name, caption);
  const total = document.createElement('span');
  total.textContent = `${count.toLocaleString('en-KE')} ${unit}${count === 1 ? '' : 's'}`;
  row.append(detail, total);
  return row;
}

function relationOptions(type: 'client' | 'project') {
  const source = type === 'client' ? records.clients : records.projects;
  return source.map((record) => ({
    value: record.id,
    label: display(type === 'client' ? record.name : record.title),
  }));
}

function createField(field: Field, value: unknown) {
  const label = document.createElement('label');
  label.textContent = field.label;
  let input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
  const type = field.type ?? 'text';

  if (type === 'textarea') {
    input = document.createElement('textarea');
    input.rows = 3;
  } else if (type === 'select' || type === 'client' || type === 'project') {
    const select = document.createElement('select');
    const options = type === 'select' ? (field.options ?? []) : relationOptions(type);
    if (type === 'client' || type === 'project') {
      const blank = document.createElement('option');
      blank.value = '';
      blank.textContent = 'Unassigned';
      select.append(blank);
    }
    for (const option of options) {
      const element = document.createElement('option');
      element.value = option.value;
      element.textContent = option.label;
      select.append(element);
    }
    input = select;
  } else {
    const element = document.createElement('input');
    element.type = type === 'checkbox' ? 'checkbox' : type;
    if (type === 'number') {
      element.step = '0.01';
      element.min = '0';
    }
    input = element;
  }

  input.dataset.field = field.key;
  if (input instanceof HTMLInputElement && input.type === 'checkbox') {
    input.checked = value === true;
    label.className = 'admin-checkbox-field';
    label.prepend(input);
  } else {
    if (field.required) input.required = true;
    if (value !== null && value !== undefined) {
      input.value = type === 'date' && String(value).includes('T') ? String(value).slice(0, 10) : String(value);
    }
    label.append(input);
  }
  if (field.hint) {
    const hint = document.createElement('small');
    hint.className = 'admin-field-hint';
    hint.textContent = field.hint;
    label.append(hint);
  }
  return label;
}

function openDialog(resource: Resource, record?: AdminRecord) {
  const dialog = $<HTMLDialogElement>('[data-record-dialog]');
  const fields = $('[data-dialog-fields]');
  const form = $<HTMLFormElement>('[data-record-form]');
  if (!dialog || !fields || !form) return;
  const meta = resourceMeta[resource];
  form.dataset.resource = resource;
  form.dataset.recordId = record?.id ?? '';
  const singular = resource === 'enquiries' ? 'enquiry' : resource === 'services' ? 'service' : resource.slice(0, -1);
  $('[data-dialog-title]')!.textContent = record ? `Edit ${singular}` : `Add ${singular}`;
  $('[data-dialog-status]')!.textContent = '';
  const defaults: Partial<Record<string, unknown>> = {
    status: resource === 'projects' ? 'planning' : resource === 'payments' ? 'pending' : 'new',
    category: 'web',
    billing_period: 'one_time',
    is_active: true,
    display_order: records[resource].length + 1,
  };
  fields.replaceChildren(...meta.fields.map((field) => createField(field, record?.[field.key] ?? defaults[field.key])));
  dialog.showModal();
}

function closeDialog() {
  const dialog = $<HTMLDialogElement>('[data-record-dialog]');
  const form = $<HTMLFormElement>('[data-record-form]');
  dialog?.close();
  form?.reset();
}

async function saveRecord(event: SubmitEvent) {
  event.preventDefault();
  const form = event.currentTarget as HTMLFormElement;
  const resource = form.dataset.resource as Resource;
  const recordId = form.dataset.recordId;
  const status = $('[data-dialog-status]')!;
  const submit = $<HTMLButtonElement>('button[type="submit"]', form)!;
  const payload: Record<string, string | number | boolean | null> = {};

  for (const field of resourceMeta[resource].fields) {
    const input = $<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(`[data-field="${field.key}"]`, form);
    if (!input) continue;
    if (input instanceof HTMLInputElement && input.type === 'checkbox') {
      payload[field.key] = input.checked;
    } else {
      const value = input.value.trim();
      payload[field.key] =
        value === ''
          ? null
          : input instanceof HTMLInputElement && input.type === 'number'
            ? Number(value)
            : field.key === 'paid_at'
              ? new Date(`${value}T00:00:00`).toISOString()
              : value;
    }
  }
  if (resource === 'projects' && !payload.slug && typeof payload.title === 'string') {
    payload.slug = payload.title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  if (resource === 'projects' && typeof payload.project_url === 'string' && payload.project_url) {
    try {
      const projectUrl = new URL(payload.project_url);
      if (projectUrl.protocol !== 'http:' && projectUrl.protocol !== 'https:') {
        status.textContent = 'Project links must start with http:// or https://.';
        return;
      }
    } catch {
      status.textContent = 'Enter a valid project link.';
      return;
    }
  }
  if (resource === 'enquiries' && !recordId) payload.status = 'new';
  if (!supabase) {
    status.textContent = 'Supabase is not configured.';
    return;
  }

  submit.disabled = true;
  status.textContent = 'Saving…';
  const result = recordId
    ? await supabase.from(resource).update(payload).eq('id', recordId)
    : await supabase.from(resource).insert(payload);
  submit.disabled = false;
  if (result.error) {
    status.textContent = `Could not save this record: ${result.error.message}`;
    console.error('Could not save admin record:', result.error.message);
    return;
  }
  closeDialog();
  showToast(recordId ? 'Record updated.' : 'Record saved.');
  await loadAll();
}

async function deleteRecord(resource: Resource, id: string) {
  const record = records[resource].find((item) => item.id === id);
  const label = display(record?.[resourceMeta[resource].primary]);
  if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
  if (!supabase) return;
  const { error } = await supabase.from(resource).delete().eq('id', id);
  if (error) {
    showError(`Could not delete record: ${error.message}`);
    return;
  }
  showToast('Record deleted.');
  await loadAll();
}

async function updateEnquiryStatus(id: string, value: string) {
  if (!supabase) return;
  const { error } = await supabase.from('enquiries').update({ status: value }).eq('id', id);
  if (error) {
    showError(`Could not update enquiry: ${error.message}`);
    return;
  }
  showToast('Enquiry status updated.');
  await loadAll();
}

async function showDashboard(userId: string) {
  if (!supabase) return;
  const { data: profile, error } = await supabase
    .from('website_profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    showError(`Could not verify admin access: ${error.message}`);
    await supabase.auth.signOut();
    return;
  }
  if (profile?.role !== 'admin') {
    showError('This account does not have admin access. Add it to the admin profiles in Supabase first.');
    await supabase.auth.signOut();
    return;
  }
  clearError();
  $('[data-login]')!.setAttribute('hidden', '');
  $('[data-dashboard]')!.removeAttribute('hidden');
  $('[data-sign-out]')!.removeAttribute('hidden');
  $$<HTMLElement>('[data-admin-nav]').forEach((element) => element.removeAttribute('hidden'));
  document.dispatchEvent(new CustomEvent('admin-authenticated'));
  await loadAll();
}

if (supabase) {
  $('[data-config-notice]')?.setAttribute('hidden', '');
  const loginForm = $<HTMLFormElement>('[data-login-form]');
  loginForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearError();
    const status = $('[data-login-status]')!;
    const values = new FormData(loginForm);
    const button = $<HTMLButtonElement>('button[type="submit"]', loginForm)!;
    button.disabled = true;
    status.textContent = 'Signing in…';
    const { data, error } = await supabase.auth.signInWithPassword({
      email: String(values.get('email') ?? ''),
      password: String(values.get('password') ?? ''),
    });
    button.disabled = false;
    if (error) {
      status.textContent = `Sign-in failed: ${error.message}`;
      return;
    }
    status.textContent = '';
    await showDashboard(data.user.id);
  });

  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) showError(`Could not restore sign-in session: ${sessionError.message}`);
  else if (sessionData.session) await showDashboard(sessionData.session.user.id);
} else {
  const status = $('[data-login-status]');
  if (status) status.textContent = 'Add your Supabase environment settings to enable admin sign-in.';
  const submit = $<HTMLButtonElement>('[data-login-form] button[type="submit"]');
  if (submit) submit.disabled = true;
}

$$<HTMLButtonElement>('[data-view]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.view ?? 'overview'));
});

$$<HTMLButtonElement>('[data-go]').forEach((button) => {
  button.addEventListener('click', () => setView(button.dataset.go ?? 'overview'));
});

$('[data-quick-enquiry]')?.addEventListener('click', () => setView('enquiries'));

$$<HTMLButtonElement>('[data-create]').forEach((button) => {
  button.addEventListener('click', () => {
    const panel = button.closest<HTMLElement>('[data-panel]');
    const resource = panel?.dataset.panel as Resource | undefined;
    if (resource && resource in resourceMeta) openDialog(resource);
  });
});

$$<HTMLInputElement>('[data-search]').forEach((input) => {
  input.addEventListener('input', () => {
    const resource = input.closest<HTMLElement>('[data-panel]')?.dataset.panel as Resource | undefined;
    if (resource && resource in resourceMeta) renderRecords(resource);
  });
});

$('[data-record-form]')?.addEventListener('submit', (event) => void saveRecord(event as SubmitEvent));
$('[data-dialog-close]')?.addEventListener('click', closeDialog);
$('[data-dialog-cancel]')?.addEventListener('click', closeDialog);
$('[data-project-media-form]')?.addEventListener('submit', (event) => void uploadProjectMedia(event as SubmitEvent));
$('[data-project-media-close]')?.addEventListener('click', () => {
  $<HTMLDialogElement>('[data-project-media-dialog]')?.close();
});
$('[data-analytics-period]')?.addEventListener('change', () => void renderAnalytics());
$('[data-analytics-refresh]')?.addEventListener('click', () => void renderAnalytics());

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;
  const projectMedia = target.closest<HTMLButtonElement>('[data-project-media-id]');
  const projectMediaPreview = target.closest<HTMLButtonElement>('[data-project-media-preview]');
  const deleteProjectMediaButton = target.closest<HTMLButtonElement>('[data-project-media-delete]');
  const edit = target.closest<HTMLButtonElement>('[data-edit-id]');
  const remove = target.closest<HTMLButtonElement>('[data-delete-id]');
  const resource = currentView as Resource;
  if (projectMedia?.dataset.projectMediaId) {
    void openProjectMedia(projectMedia.dataset.projectMediaId);
  } else if (projectMediaPreview?.dataset.projectMediaPreview) {
    void setProjectCardPreview(projectMediaPreview.dataset.projectMediaPreview);
  } else if (deleteProjectMediaButton?.dataset.projectMediaDelete) {
    void deleteProjectMedia(deleteProjectMediaButton.dataset.projectMediaDelete);
  } else if (edit && resource in resourceMeta) {
    const record = records[resource].find((item) => item.id === edit.dataset.editId);
    if (record) openDialog(resource, record);
  } else if (remove && resource in resourceMeta && remove.dataset.deleteId) {
    void deleteRecord(resource, remove.dataset.deleteId);
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (target instanceof HTMLSelectElement && target.dataset.statusId) {
    void updateEnquiryStatus(target.dataset.statusId, target.value);
  }
});

$('[data-sign-out]')?.addEventListener('click', async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    showError(`Could not sign out: ${error.message}`);
    return;
  }
  $('[data-dashboard]')!.setAttribute('hidden', '');
  $('[data-login]')!.removeAttribute('hidden');
  $('[data-sign-out]')!.setAttribute('hidden', '');
  $$<HTMLElement>('[data-admin-nav]').forEach((element) => element.setAttribute('hidden', ''));
  showToast('You have signed out.');
});
