import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

type PortalProject = { id: string; title: string; client_id: string | null; preview_url: string | null };
type PortalClient = { id: string; name: string; email: string | null };

const supabase = isSupabaseConfigured ? getSupabaseClient() : null;
const projectSelect = document.querySelector<HTMLSelectElement>('[data-portal-project]');
const feed = document.querySelector<HTMLElement>('[data-portal-feed]');
const portalStatus = document.querySelector<HTMLElement>('[data-portal-admin-status]');
const accessStatus = document.querySelector<HTMLElement>('[data-access-admin-status]');
let projects: PortalProject[] = [];
let currentProjectId = '';
let accessClients: PortalClient[] = [];

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text) element.textContent = text;
  return element;
}

function setPortalStatus(message: string) {
  if (portalStatus) portalStatus.textContent = message;
}

function setAccessStatus(message: string) {
  if (accessStatus) accessStatus.textContent = message;
}

function dateLabel(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

function humanize(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function verifyAdmin() {
  if (!supabase) return false;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    setPortalStatus(`Could not restore sign-in: ${sessionError.message}`);
    return false;
  }
  const user = sessionData.session?.user;
  if (!user) return false;
  const { data: profile, error } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (error) {
    setPortalStatus(`Could not verify admin access: ${error.message}`);
    return false;
  }
  return profile?.role === 'admin';
}

async function activateAdmin() {
  if (!(await verifyAdmin())) return;
  await Promise.all([loadProjects(), loadAccessRequests()]);
}

async function loadProjects() {
  if (!supabase || !projectSelect) return;
  const { data, error } = await supabase
    .from('projects')
    .select('id, title, client_id, preview_url')
    .order('created_at', { ascending: false });
  if (error) {
    setPortalStatus(`Could not load projects: ${error.message}`);
    return;
  }

  projects = (data ?? []) as PortalProject[];
  projectSelect.replaceChildren();
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = projects.length ? 'Choose a project…' : 'Add a project first';
  projectSelect.append(placeholder);
  for (const project of projects) {
    const option = document.createElement('option');
    option.value = project.id;
    option.textContent = project.title;
    projectSelect.append(option);
  }
  if (!projects.length) {
    if (feed)
      feed.replaceChildren(
        node('p', 'admin-empty', 'Add a project in the Projects section to start using the client portal.'),
      );
    return;
  }
  currentProjectId = projects.some((project) => project.id === currentProjectId) ? currentProjectId : projects[0].id;
  projectSelect.value = currentProjectId;
  await loadProjectActivity();
}

function selectedProject() {
  return projects.find((project) => project.id === currentProjectId);
}

async function loadProjectActivity() {
  if (!supabase || !feed || !currentProjectId) return;
  const project = selectedProject();
  const previewInput = document.querySelector<HTMLInputElement>('[data-preview-form] input[name="preview_url"]');
  if (previewInput) previewInput.value = project?.preview_url ?? '';

  const [milestonesResult, commentsResult, approvalsResult, filesResult] = await Promise.all([
    supabase
      .from('project_milestones')
      .select('id, title, status, due_date, display_order')
      .eq('project_id', currentProjectId)
      .order('display_order'),
    supabase
      .from('project_comments')
      .select('id, author_id, body, created_at')
      .eq('project_id', currentProjectId)
      .order('created_at', { ascending: false }),
    supabase
      .from('milestone_approvals')
      .select('id, milestone_id, decision, note, created_at')
      .eq('project_id', currentProjectId)
      .order('created_at', { ascending: false }),
    supabase
      .from('project_files')
      .select('id, name, created_at')
      .eq('project_id', currentProjectId)
      .order('created_at', { ascending: false }),
  ]);
  const failed = [milestonesResult, commentsResult, approvalsResult, filesResult].find((result) => result.error);
  if (failed?.error) {
    setPortalStatus(`Could not load client activity: ${failed.error.message}`);
    return;
  }

  feed.replaceChildren();
  const milestones = milestonesResult.data ?? [];
  const comments = commentsResult.data ?? [];
  const approvals = approvalsResult.data ?? [];
  const files = filesResult.data ?? [];
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError) {
    setPortalStatus(`Could not verify the signed-in admin: ${userError.message}`);
    return;
  }
  if (!milestones.length && !comments.length && !approvals.length && !files.length) {
    feed.append(node('p', 'admin-empty', 'No client activity for this project yet.'));
  }

  if (milestones.length) {
    feed.append(node('h3', 'admin-portal-feed-heading', 'Milestones'));
    for (const milestone of milestones) {
      const row = node('div', 'admin-portal-feed-row');
      const detail = node('div', '');
      detail.append(
        node('strong', '', milestone.title),
        node(
          'small',
          '',
          `${humanize(milestone.status)}${milestone.due_date ? ` · Due ${dateLabel(milestone.due_date)}` : ''}`,
        ),
      );
      const select = document.createElement('select');
      select.className = 'admin-status-select';
      select.setAttribute('aria-label', `Update milestone ${milestone.title}`);
      for (const status of ['planned', 'in_progress', 'review', 'completed']) {
        const option = document.createElement('option');
        option.value = status;
        option.textContent = humanize(status);
        option.selected = milestone.status === status;
        select.append(option);
      }
      select.addEventListener('change', () => void updateMilestone(milestone.id, select.value));
      row.append(detail, select);
      feed.append(row);
      const approval = approvals.find((item) => item.milestone_id === milestone.id);
      if (approval) {
        const response = node(
          'p',
          'admin-portal-response',
          `${humanize(approval.decision)}${approval.note ? ` — ${approval.note}` : ''}`,
        );
        feed.append(response);
      }
    }
  }

  if (comments.length) {
    feed.append(node('h3', 'admin-portal-feed-heading', 'Recent feedback'));
    for (const comment of comments) {
      const row = node('article', 'admin-portal-comment');
      row.append(node('div', 'admin-portal-feed-row'));
      row.firstElementChild?.append(
        node('strong', '', comment.author_id === userData.user?.id ? 'You' : 'Client'),
        node('small', '', dateLabel(comment.created_at)),
      );
      row.append(node('p', '', comment.body));
      feed.append(row);
    }
    const reply = document.createElement('form');
    reply.className = 'admin-form-stack';
    reply.dataset.adminReply = '';
    reply.append(node('label', '', 'Reply to client'));
    const label = reply.lastElementChild as HTMLLabelElement;
    const textarea = document.createElement('textarea');
    textarea.name = 'body';
    textarea.rows = 3;
    textarea.maxLength = 2000;
    textarea.required = true;
    label.append(textarea);
    const button = node('button', 'admin-button admin-button-primary', 'Send reply');
    button.type = 'submit';
    reply.append(button);
    reply.addEventListener('submit', (event) => {
      event.preventDefault();
      void sendAdminReply(textarea, button);
    });
    feed.append(reply);
  }

  if (files.length) {
    feed.append(node('h3', 'admin-portal-feed-heading', 'Shared files'));
    for (const file of files) {
      feed.append(node('p', 'admin-portal-response', `${file.name} · ${dateLabel(file.created_at)}`));
    }
  }
}

async function updateMilestone(id: string, status: string) {
  if (!supabase) return;
  const { error } = await supabase.from('project_milestones').update({ status }).eq('id', id);
  if (error) {
    setPortalStatus(`Could not update milestone: ${error.message}`);
    return;
  }
  setPortalStatus(`Milestone moved to ${humanize(status)}.`);
  await loadProjectActivity();
}

async function sendAdminReply(input: HTMLTextAreaElement, button: HTMLButtonElement) {
  if (!supabase || !currentProjectId) return;
  const body = input.value.trim();
  if (!body) return;
  button.disabled = true;
  const { error } = await supabase.from('project_comments').insert({ project_id: currentProjectId, body });
  button.disabled = false;
  if (error) {
    setPortalStatus(`Could not send reply: ${error.message}`);
    return;
  }
  setPortalStatus('Reply sent to the client.');
  await loadProjectActivity();
}

async function loadAccessRequests() {
  if (!supabase) return;
  const list = document.querySelector<HTMLElement>('[data-access-list]');
  const count = document.querySelector<HTMLElement>('[data-access-count]');
  const badge = document.querySelector<HTMLElement>('[data-pending-access-count]');
  if (!list || !count) return;
  const [profilesResult, clientsResult] = await Promise.all([
    supabase.from('profiles').select('id, email, full_name, requested_at').eq('role', 'pending').order('requested_at'),
    supabase.from('clients').select('id, name, email').order('name'),
  ]);
  const error = profilesResult.error ?? clientsResult.error;
  if (error) {
    setAccessStatus(`Could not load access requests: ${error.message}`);
    return;
  }
  accessClients = (clientsResult.data ?? []) as PortalClient[];
  const pending = profilesResult.data ?? [];
  count.textContent = `${pending.length} pending account${pending.length === 1 ? '' : 's'}`;
  if (badge) {
    badge.textContent = String(pending.length);
    badge.hidden = pending.length === 0;
  }
  list.replaceChildren();
  if (!pending.length) {
    list.append(node('p', 'admin-empty', 'No pending account requests.'));
    return;
  }
  for (const profile of pending) {
    const row = node('article', 'admin-access-row');
    const detail = node('div', 'admin-record-main');
    detail.append(
      node('strong', '', profile.full_name || profile.email || 'New account'),
      node('small', '', `${profile.email || 'No email'} · Requested ${dateLabel(profile.requested_at)}`),
    );
    const controls = node('div', 'admin-access-controls');
    const select = document.createElement('select');
    select.className = 'admin-status-select';
    select.setAttribute('aria-label', `Choose client record for ${profile.email ?? 'account'}`);
    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = accessClients.length ? 'Assign to client…' : 'Add a client first';
    select.append(placeholder);
    for (const client of accessClients) {
      const option = document.createElement('option');
      option.value = client.id;
      option.textContent = `${client.name}${client.email ? ` · ${client.email}` : ''}`;
      select.append(option);
    }
    const approve = node('button', 'admin-button admin-button-primary', 'Approve & link');
    approve.type = 'button';
    approve.disabled = !accessClients.length;
    approve.addEventListener('click', () => {
      if (select.value) void approveAccount(profile.id, select.value);
    });
    controls.append(select, approve);
    row.append(detail, controls);
    list.append(row);
  }
}

async function approveAccount(profileId: string, clientId: string) {
  if (!supabase) return;
  const { error } = await supabase
    .from('profiles')
    .update({ role: 'client', client_id: clientId })
    .eq('id', profileId)
    .eq('role', 'pending');
  if (error) {
    setAccessStatus(`Could not approve this account: ${error.message}`);
    return;
  }
  setAccessStatus('Client account approved and linked.');
  await loadAccessRequests();
}

document.querySelector<HTMLSelectElement>('[data-portal-project]')?.addEventListener('change', (event) => {
  currentProjectId = (event.currentTarget as HTMLSelectElement).value;
  void loadProjectActivity();
});

document.querySelector<HTMLFormElement>('[data-preview-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase || !currentProjectId) {
    setPortalStatus('Choose a project first.');
    return;
  }
  const form = event.currentTarget as HTMLFormElement;
  const input = form.elements.namedItem('preview_url') as HTMLInputElement;
  const value = input.value.trim();
  if (value) {
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only http and https links are supported.');
    } catch (error) {
      setPortalStatus(error instanceof Error ? error.message : 'Enter a valid preview URL.');
      return;
    }
  }
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  const { error } = await supabase
    .from('projects')
    .update({ preview_url: value || null })
    .eq('id', currentProjectId);
  button.disabled = false;
  if (error) {
    setPortalStatus(`Could not save preview link: ${error.message}`);
    return;
  }
  const project = selectedProject();
  if (project) project.preview_url = value || null;
  setPortalStatus('Preview link saved. The client can open it from their portal.');
});

document.querySelector<HTMLFormElement>('[data-update-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase || !currentProjectId) {
    setPortalStatus('Choose a project first.');
    return;
  }
  const form = event.currentTarget as HTMLFormElement;
  const values = new FormData(form);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  const { error } = await supabase.from('project_updates').insert({
    project_id: currentProjectId,
    title: String(values.get('title') ?? '').trim(),
    body: String(values.get('body') ?? '').trim(),
  });
  button.disabled = false;
  if (error) {
    setPortalStatus(`Could not publish update: ${error.message}`);
    return;
  }
  form.reset();
  setPortalStatus('Progress update published.');
  await loadProjectActivity();
});

document.querySelector<HTMLFormElement>('[data-milestone-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase || !currentProjectId) {
    setPortalStatus('Choose a project first.');
    return;
  }
  const form = event.currentTarget as HTMLFormElement;
  const values = new FormData(form);
  const { count, error: countError } = await supabase
    .from('project_milestones')
    .select('id', { count: 'exact', head: true })
    .eq('project_id', currentProjectId);
  if (countError) {
    setPortalStatus(`Could not check milestone order: ${countError.message}`);
    return;
  }
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  const { error } = await supabase.from('project_milestones').insert({
    project_id: currentProjectId,
    title: String(values.get('title') ?? '').trim(),
    description: String(values.get('description') ?? '').trim(),
    due_date: String(values.get('due_date') ?? '') || null,
    display_order: (count ?? 0) + 1,
  });
  button.disabled = false;
  if (error) {
    setPortalStatus(`Could not add milestone: ${error.message}`);
    return;
  }
  form.reset();
  setPortalStatus('Milestone added.');
  await loadProjectActivity();
});

document.querySelector<HTMLFormElement>('[data-file-form]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase || !currentProjectId) {
    setPortalStatus('Choose a project first.');
    return;
  }
  const form = event.currentTarget as HTMLFormElement;
  const input = form.elements.namedItem('file') as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    setPortalStatus('Files must be 10 MB or smaller.');
    return;
  }
  const path = `${currentProjectId}/${crypto.randomUUID()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  const { error: uploadError } = await supabase.storage
    .from('client-project-files')
    .upload(path, file, { upsert: false });
  if (uploadError) {
    button.disabled = false;
    setPortalStatus(`Could not upload file: ${uploadError.message}`);
    return;
  }
  const { error: recordError } = await supabase.from('project_files').insert({
    project_id: currentProjectId,
    name: file.name,
    storage_path: path,
  });
  button.disabled = false;
  if (recordError) {
    const { error: cleanupError } = await supabase.storage.from('client-project-files').remove([path]);
    setPortalStatus(
      cleanupError
        ? `Could not save file details (${recordError.message}); cleanup also failed (${cleanupError.message}).`
        : `Could not save file details: ${recordError.message}. The uploaded file was removed.`,
    );
    return;
  }
  form.reset();
  setPortalStatus('File shared with the client.');
  await loadProjectActivity();
});

document
  .querySelector<HTMLButtonElement>('[data-view="portal"]')
  ?.addEventListener('click', () => void loadProjectActivity());
document
  .querySelector<HTMLButtonElement>('[data-view="access"]')
  ?.addEventListener('click', () => void loadAccessRequests());
document.addEventListener('admin-authenticated', () => void activateAdmin());
void activateAdmin();
