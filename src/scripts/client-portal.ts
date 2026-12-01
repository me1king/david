import { getSupabaseClient, isSupabaseConfigured } from '../lib/supabase';

type Project = {
  id: string;
  title: string;
  status: string;
  summary: string;
  preview_url: string | null;
};

const supabase = isSupabaseConfigured ? getSupabaseClient() : null;
const authPanel = document.querySelector<HTMLElement>('[data-portal-auth]');
const dashboard = document.querySelector<HTMLElement>('[data-client-dashboard]');
const statusMessage = document.querySelector<HTMLElement>('[data-portal-status]');
const projectList = document.querySelector<HTMLElement>('[data-projects]');
let liveChannel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
let currentUserId = '';

function setStatus(message: string) {
  if (statusMessage) statusMessage.textContent = message;
}

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

function humanize(value: string) {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function showAccount(userId: string, email: string) {
  if (!supabase) return;
  const { data: profile, error } = await supabase
    .from('website_profiles')
    .select('role, client_id, full_name')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    setStatus(`Could not check your account access: ${error.message}`);
    return;
  }
  if (!profile) {
    setStatus('Your account is not ready yet. Please contact David for help.');
    return;
  }
  if (profile.role === 'admin') {
    const adminUrl = document.querySelector<HTMLElement>('[data-admin-url]')?.dataset.adminUrl;
    if (adminUrl) window.location.assign(adminUrl);
    return;
  }
  if (profile.role === 'pending') {
    setStatus('Your account request is waiting for approval. You’ll see your project here once it’s approved.');
    return;
  }
  if (profile.role !== 'client' || !profile.client_id) {
    setStatus('Your account is not linked to a client record yet. Please contact David for help.');
    return;
  }

  currentUserId = userId;
  setStatus('');
  if (authPanel) authPanel.hidden = true;
  dashboard?.removeAttribute('hidden');
  const heading = document.querySelector<HTMLElement>('[data-client-heading]');
  const emailNode = document.querySelector<HTMLElement>('[data-client-email]');
  if (heading) heading.textContent = profile.full_name ? `Welcome, ${profile.full_name}` : 'Your workspace';
  if (emailNode) emailNode.textContent = email;
  await loadProjects(profile.client_id);
}

async function loadProjects(clientId: string) {
  if (!supabase || !projectList) return;
  const { data, error } = await supabase
    .from('projects')
    .select('id, title, status, summary, preview_url')
    .eq('client_id', clientId)
    .order('created_at', { ascending: false });
  if (error) {
    setStatus(`Could not load your projects: ${error.message}`);
    return;
  }

  const projects = (data ?? []) as Project[];
  projectList.replaceChildren();
  const empty = document.querySelector<HTMLElement>('[data-client-empty]');
  if (empty) empty.hidden = projects.length > 0;
  for (const project of projects) {
    const card = await renderProject(project);
    projectList.append(card);
  }
  subscribeToProjects(projects);
}

async function renderProject(project: Project) {
  if (!supabase) return element('article', 'theme-panel rounded-3xl border p-6', 'Supabase is not configured.');

  const article = element('article', 'theme-panel grid gap-6 rounded-3xl border p-5 sm:p-8');
  const heading = element('div', 'flex flex-wrap items-start justify-between gap-4');
  const titleGroup = element('div', 'min-w-0');
  titleGroup.append(
    element('p', 'mb-2 text-sm font-semibold text-primary-text', humanize(project.status)),
    element('h2', 'heading mb-2 text-2xl sm:text-3xl', project.title),
    element('p', 'mb-0 max-w-2xl leading-relaxed text-subtle', project.summary || 'Project updates will appear here.'),
  );
  heading.append(titleGroup);
  if (project.preview_url) {
    const preview = element(
      'a',
      'btn btn-primary shrink-0 justify-between gap-2 px-5 text-ink',
      'Preview your project',
    );
    preview.href = project.preview_url;
    preview.target = '_blank';
    preview.rel = 'noopener noreferrer';
    heading.append(preview);
  }
  article.append(heading);

  const projectContent = document.createElement('div');
  projectContent.className = 'grid gap-6';
  projectContent.dataset.projectContent = project.id;
  article.append(projectContent);
  await renderProjectContent(project.id, projectContent);
  return article;
}

async function renderProjectContent(projectId: string, container: HTMLElement) {
  if (!supabase) return;
  const [updatesResult, milestonesResult, commentsResult, filesResult, approvalsResult] = await Promise.all([
    supabase
      .from('project_updates')
      .select('id, title, body, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false }),
    supabase
      .from('project_milestones')
      .select('id, title, description, status, due_date, display_order, updated_at')
      .eq('project_id', projectId)
      .order('display_order'),
    supabase
      .from('project_comments')
      .select('id, author_id, body, created_at')
      .eq('project_id', projectId)
      .order('created_at'),
    supabase
      .from('project_files')
      .select('id, name, storage_path, update_id, mime_type, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false }),
    supabase
      .from('milestone_approvals')
      .select('id, milestone_id, decision, note, created_at')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false }),
  ]);
  const failed = [updatesResult, milestonesResult, commentsResult, filesResult, approvalsResult].find(
    (result) => result.error,
  );
  if (failed?.error) {
    setStatus(`Could not load project details: ${failed.error.message}`);
    return;
  }

  container.replaceChildren();
  const milestones = milestonesResult.data ?? [];
  const updates = updatesResult.data ?? [];
  const comments = commentsResult.data ?? [];
  const files = filesResult.data ?? [];
  const approvals = approvalsResult.data ?? [];

  const progress = element('section', 'grid gap-3');
  progress.append(element('h3', 'heading mb-0 text-xl', 'Project milestones'));
  if (!milestones.length)
    progress.append(element('p', 'mb-0 text-subtle', 'Milestones will appear here as your project gets underway.'));
  for (const milestone of milestones) {
    const row = element(
      'article',
      'theme-surface grid gap-3 rounded-2xl border p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center',
    );
    const info = element('div', 'min-w-0');
    info.append(element('strong', 'block text-default', milestone.title));
    if (milestone.description)
      info.append(element('p', 'mb-1 mt-1 text-sm leading-relaxed text-subtle', milestone.description));
    if (milestone.due_date) info.append(element('small', 'text-subtle', `Target: ${dateLabel(milestone.due_date)}`));
    const latestApproval = approvals.find((approval) => approval.milestone_id === milestone.id);
    const activeApproval =
      latestApproval && new Date(latestApproval.created_at) > new Date(milestone.updated_at) ? latestApproval : null;
    const state = element(
      'span',
      'text-sm font-semibold text-primary-text',
      activeApproval
        ? activeApproval.decision === 'approved'
          ? 'Approved'
          : 'Changes requested'
        : humanize(milestone.status),
    );
    row.append(info, state);
    if (milestone.status === 'review' && !activeApproval) {
      const actions = element('div', 'flex flex-wrap gap-2 sm:col-span-2');
      const approve = element('button', 'btn btn-primary px-4 text-ink', 'Approve milestone');
      approve.type = 'button';
      approve.addEventListener('click', () => void submitApproval(projectId, milestone.id, 'approved'));
      const revise = element('button', 'btn btn-outline-neutral px-4', 'Request a change');
      revise.type = 'button';
      revise.addEventListener('click', () => void submitApproval(projectId, milestone.id, 'changes_requested'));
      actions.append(approve, revise);
      row.append(actions);
    }
    progress.append(row);
  }
  container.append(progress);

  const updatesSection = element('section', 'grid gap-3');
  updatesSection.append(element('h3', 'heading mb-0 text-xl', 'Progress updates'));
  if (!updates.length)
    updatesSection.append(element('p', 'mb-0 text-subtle', 'David’s project updates will show here.'));
  for (const update of updates) {
    const item = element('article', 'theme-surface rounded-2xl border p-4');
    item.append(element('div', 'mb-2 flex flex-wrap items-center justify-between gap-2'));
    const meta = item.firstElementChild;
    meta?.append(
      element('strong', 'text-default', update.title),
      element('time', 'text-sm text-subtle', dateLabel(update.created_at)),
    );
    item.append(element('p', 'mb-0 whitespace-pre-wrap leading-relaxed text-subtle', update.body));
    const attachments = files.filter((file) => file.update_id === update.id);
    if (attachments.length) {
      const gallery = element('div', 'grid gap-3 md:grid-cols-2');
      gallery.append(...(await Promise.all(attachments.map(renderProjectFile))));
      item.append(gallery);
    }
    updatesSection.append(item);
  }
  container.append(updatesSection);

  const filesSection = element('section', 'grid gap-3');
  filesSection.append(element('h3', 'heading mb-0 text-xl', 'Shared files'));
  const sharedFiles = files.filter((file) => !file.update_id);
  if (!sharedFiles.length)
    filesSection.append(element('p', 'mb-0 text-subtle', 'Files shared for your project will appear here.'));
  else {
    const gallery = element('div', 'grid gap-3 md:grid-cols-2');
    gallery.append(...(await Promise.all(sharedFiles.map(renderProjectFile))));
    filesSection.append(gallery);
  }
  container.append(filesSection);

  const commentsSection = element('section', 'grid gap-3');
  commentsSection.append(element('h3', 'heading mb-0 text-xl', 'Feedback & discussion'));
  const thread = element('div', 'grid gap-3');
  if (!comments.length) thread.append(element('p', 'mb-0 text-subtle', 'Send a note or question to David here.'));
  for (const comment of comments) {
    const item = element('article', 'theme-surface rounded-2xl border p-4');
    const author = comment.author_id === currentUserId ? 'You' : 'David';
    item.append(element('div', 'mb-2 flex items-center justify-between gap-2'));
    item.firstElementChild?.append(
      element('strong', 'text-default', author),
      element('time', 'text-sm text-subtle', dateLabel(comment.created_at)),
    );
    item.append(element('p', 'mb-0 whitespace-pre-wrap leading-relaxed text-subtle', comment.body));
    thread.append(item);
  }
  commentsSection.append(thread);
  const commentForm = document.createElement('form');
  commentForm.className = 'grid gap-3';
  const input = document.createElement('textarea');
  input.className = 'theme-field form-control min-h-24 rounded-xl px-4 py-3';
  input.name = 'body';
  input.maxLength = 2000;
  input.required = true;
  input.placeholder = 'Share feedback or ask a question…';
  const send = element('button', 'btn btn-primary w-fit px-5 text-ink', 'Send feedback');
  send.type = 'submit';
  commentForm.append(input, send);
  commentForm.addEventListener('submit', (event) => {
    event.preventDefault();
    void submitComment(projectId, input, send);
  });
  commentsSection.append(commentForm);
  container.append(commentsSection);
}

async function renderProjectFile(file: { id: string; name: string; storage_path: string; mime_type: string | null }) {
  const card = element('article', 'theme-surface grid gap-2 rounded-2xl border p-3');
  const mimeType = file.mime_type ?? '';
  if (mimeType.startsWith('image/') || mimeType.startsWith('video/')) {
    if (!supabase) {
      card.append(element('p', 'm-0 text-sm text-subtle', 'Supabase is not configured.'));
      return card;
    }
    const { data, error } = await supabase.storage
      .from('client-project-files')
      .createSignedUrl(file.storage_path, 14400);
    if (error) {
      setStatus(`Could not load ${file.name}: ${error.message}`);
      card.append(element('p', 'm-0 text-sm text-subtle', `Preview unavailable: ${file.name}`));
      return card;
    }
    if (mimeType.startsWith('image/')) {
      const image = document.createElement('img');
      image.className = 'h-auto max-h-[34rem] w-full rounded-xl object-contain';
      image.src = data.signedUrl;
      image.alt = file.name;
      image.loading = 'lazy';
      card.append(image);
    } else {
      const video = document.createElement('video');
      video.className = 'max-h-[34rem] w-full rounded-xl bg-black';
      video.controls = true;
      video.preload = 'metadata';
      video.setAttribute('aria-label', file.name);
      const source = document.createElement('source');
      source.src = data.signedUrl;
      source.type = mimeType;
      video.append(source);
      video.append('Your browser does not support embedded video.');
      card.append(video);
      const download = element('button', 'btn btn-outline-neutral justify-between gap-3 px-4', 'Download video');
      download.type = 'button';
      download.addEventListener('click', () => void downloadFile(file.storage_path));
      card.append(download);
    }
    card.append(element('small', 'text-sm text-subtle', file.name));
    return card;
  }

  const download = element('button', 'btn btn-outline-neutral justify-between gap-3 px-4', file.name);
  download.type = 'button';
  download.addEventListener('click', () => void downloadFile(file.storage_path));
  card.append(download);
  return card;
}

async function submitApproval(projectId: string, milestoneId: string, decision: 'approved' | 'changes_requested') {
  if (!supabase) return;
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    setStatus(`Could not confirm your sign-in: ${userError?.message ?? 'Please sign in again.'}`);
    return;
  }
  const { error } = await supabase.from('milestone_approvals').insert({
    project_id: projectId,
    milestone_id: milestoneId,
    decision,
    submitted_by: userData.user.id,
  });
  if (error) {
    setStatus(`Could not submit your milestone response: ${error.message}`);
    return;
  }
  setStatus(decision === 'approved' ? 'Milestone approved.' : 'Change request sent to David.');
  const container = document.querySelector<HTMLElement>(`[data-project-content="${projectId}"]`);
  if (container) await renderProjectContent(projectId, container);
}

async function submitComment(projectId: string, input: HTMLTextAreaElement, button: HTMLButtonElement) {
  if (!supabase) return;
  const body = input.value.trim();
  if (!body) return;
  button.disabled = true;
  const { error } = await supabase.from('project_comments').insert({ project_id: projectId, body });
  button.disabled = false;
  if (error) {
    setStatus(`Could not send feedback: ${error.message}`);
    return;
  }
  input.value = '';
  setStatus('Feedback sent.');
  const container = document.querySelector<HTMLElement>(`[data-project-content="${projectId}"]`);
  if (container) await renderProjectContent(projectId, container);
}

async function downloadFile(path: string) {
  if (!supabase) return;
  const fileWindow = window.open('about:blank', '_blank');
  if (fileWindow) fileWindow.opener = null;
  const { data, error } = await supabase.storage.from('client-project-files').createSignedUrl(path, 3600);
  if (error) {
    fileWindow?.close();
    setStatus(`Could not prepare file download: ${error.message}`);
    return;
  }
  if (fileWindow) fileWindow.location.assign(data.signedUrl);
  else window.location.assign(data.signedUrl);
}

function subscribeToProjects(projects: Project[]) {
  if (!supabase || !projects.length) return;
  if (liveChannel) void supabase.removeChannel(liveChannel);
  let channel = supabase.channel(`client-projects-${currentUserId}`);
  const tables = ['project_updates', 'project_milestones', 'project_comments', 'milestone_approvals', 'project_files'];
  for (const project of projects) {
    for (const table of tables) {
      channel = channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `project_id=eq.${project.id}` },
        () => {
          const container = document.querySelector<HTMLElement>(`[data-project-content="${project.id}"]`);
          if (container) void renderProjectContent(project.id, container);
        },
      );
    }
  }
  liveChannel = channel.subscribe((state) => {
    if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
      setStatus('Live updates could not connect. Refresh this page to check for the latest project activity.');
    }
  });
}

async function handleAuth() {
  if (!supabase) {
    setStatus('The client portal is not connected yet. Please try again later.');
    return;
  }
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    setStatus(`Could not restore your sign-in: ${error.message}`);
    return;
  }
  if (data.session) {
    await showAccount(data.session.user.id, data.session.user.email ?? '');
  }
}

document.querySelector<HTMLFormElement>('[data-sign-in]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) return;
  const form = event.currentTarget as HTMLFormElement;
  const values = new FormData(form);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  setStatus('Signing in…');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(values.get('email') ?? ''),
    password: String(values.get('password') ?? ''),
  });
  button.disabled = false;
  if (error) {
    setStatus(`Sign-in failed: ${error.message}`);
    return;
  }
  await showAccount(data.user.id, data.user.email ?? '');
});

document.querySelector<HTMLFormElement>('[data-sign-up]')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!supabase) return;
  const form = event.currentTarget as HTMLFormElement;
  const values = new FormData(form);
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  button.disabled = true;
  setStatus('Creating your account…');
  const portalPath = document.querySelector<HTMLElement>('[data-portal-url]')?.dataset.portalUrl;
  const { data, error } = await supabase.auth.signUp({
    email: String(values.get('email') ?? '').trim(),
    password: String(values.get('password') ?? ''),
    options: {
      data: { full_name: String(values.get('full_name') ?? '').trim() },
      ...(portalPath ? { emailRedirectTo: new URL(portalPath, window.location.origin).toString() } : {}),
    },
  });
  button.disabled = false;
  if (error) {
    setStatus(`Could not create your account: ${error.message}`);
    return;
  }
  if (data.session && data.user) {
    await showAccount(data.user.id, data.user.email ?? '');
    return;
  }
  form.reset();
  setStatus('Check your email to confirm your account. After confirmation, your access request will be reviewed.');
});

document.querySelector<HTMLButtonElement>('[data-client-sign-out]')?.addEventListener('click', async () => {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) {
    setStatus(`Could not sign out: ${error.message}`);
    return;
  }
  if (liveChannel) await supabase.removeChannel(liveChannel);
  window.location.reload();
});

void handleAuth();
