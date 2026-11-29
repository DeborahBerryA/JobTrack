// JobTrack frontend: plain JavaScript using the /api/applications API.
// User data is only inserted with textContent / DOM properties, never innerHTML.

const STATUSES = [
  { value: 'to_apply', label: 'To apply' },
  { value: 'applied', label: 'Applied' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

const VIEWS = {
  overview: {
    name: 'Overview',
    title: 'My applications',
    subtitle: 'Your next opportunity starts here.',
    showStats: true,
  },
  applications: {
    name: 'Applications',
    title: 'Applications',
    subtitle: 'All your applications in one place.',
    showStats: false,
  },
  interviews: {
    name: 'Interviews',
    title: 'Interviews',
    subtitle: 'Applications at the interview stage.',
    showStats: false,
    status: 'interview',
  },
};

// Static icons (no user data)
const ICONS = {
  edit: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 4.5l4 4L8.5 19.5 4 20l.5-4.5z"/><path d="M13.5 6.5l4 4"/></svg>',
  delete: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  link: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M17 14v6H4V7h6"/></svg>',
};

const state = {
  applications: [],
  view: 'overview',
  statusFilter: '',
  search: '',
  editing: null, // application being edited, or null when adding
  deleting: null, // application waiting for delete confirmation
};

const $ = (id) => document.getElementById(id);

const el = {
  navItems: document.querySelectorAll('.nav-item'),
  breadcrumb: $('breadcrumb-current'),
  title: $('page-title'),
  subtitle: $('page-subtitle'),
  newButton: $('new-button'),
  error: $('error'),
  errorMessage: $('error-message'),
  errorClose: $('error-close'),
  stats: $('stats'),
  statTotal: $('stat-total'),
  statApplied: $('stat-applied'),
  statInterview: $('stat-interview'),
  statOffer: $('stat-offer'),
  filterWrap: $('filter-wrap'),
  filter: $('status-filter'),
  search: $('search'),
  loading: $('loading'),
  table: $('table'),
  rows: $('rows'),
  empty: $('empty'),
  showing: $('showing'),
  formDialog: $('form-dialog'),
  form: $('app-form'),
  formTitle: $('form-title'),
  formStatus: $('form-status'),
  formError: $('form-error'),
  formCancel: $('form-cancel'),
  formSubmit: $('form-submit'),
  deleteDialog: $('delete-dialog'),
  deleteText: $('delete-text'),
  deleteError: $('delete-error'),
  deleteCancel: $('delete-cancel'),
  deleteConfirm: $('delete-confirm'),
};

// ---------- API ----------

async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(path, {
      ...options,
      headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    });
  } catch {
    throw new Error('Could not reach the server. Check that JobTrack is running.');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (data && data.error) message = data.error;
    } catch {
      // Response was not JSON: keep the generic message
    }
    throw new Error(message);
  }

  return response.status === 204 ? null : response.json();
}

// ---------- Helpers ----------

function statusLabel(value) {
  const status = STATUSES.find((s) => s.value === value);
  return status ? status.label : value;
}

function fillStatusOptions(select, { includeAll = false } = {}) {
  if (includeAll) select.append(new Option('All', ''));
  for (const status of STATUSES) {
    select.append(new Option(status.label, status.value));
  }
}

function formatDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function avatarColor(name) {
  let sum = 0;
  for (const char of name) sum += char.codePointAt(0);
  return sum % 5;
}

function icon(name) {
  const template = document.createElement('template');
  template.innerHTML = ICONS[name]; // static markup only
  return template.content.firstChild;
}

function showError(message) {
  el.errorMessage.textContent = message;
  el.error.hidden = false;
}

function clearError() {
  el.error.hidden = true;
  el.errorMessage.textContent = '';
}

// ---------- Rendering ----------

function render() {
  const view = VIEWS[state.view];

  // Header and navigation
  el.breadcrumb.textContent = view.name;
  el.title.textContent = view.title;
  el.subtitle.textContent = view.subtitle;
  document.title = `${view.name} · JobTrack`;
  for (const item of el.navItems) {
    if (item.dataset.view === state.view) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  }

  // Stats always count every application
  const count = (status) => state.applications.filter((a) => a.status === status).length;
  el.stats.hidden = !view.showStats;
  el.statTotal.textContent = state.applications.length;
  el.statApplied.textContent = count('applied');
  el.statInterview.textContent = count('interview');
  el.statOffer.textContent = count('offer');

  // The Interviews view has a fixed status, so its filter is hidden
  el.filterWrap.hidden = Boolean(view.status);

  const inView = view.status
    ? state.applications.filter((a) => a.status === view.status)
    : state.applications;

  const query = state.search.trim().toLowerCase();
  const visible = inView.filter((a) => {
    if (!view.status && state.statusFilter && a.status !== state.statusFilter) return false;
    if (!query) return true;
    return a.company.toLowerCase().includes(query) || a.position.toLowerCase().includes(query);
  });

  el.rows.replaceChildren(...visible.map(createRow));
  el.table.hidden = visible.length === 0;
  el.empty.hidden = visible.length > 0;
  if (visible.length === 0) {
    el.empty.textContent = emptyMessage(inView.length);
  }

  const noun = inView.length === 1 ? 'application' : 'applications';
  el.showing.textContent = `Showing ${visible.length} of ${inView.length} ${noun}`;
}

function emptyMessage(totalInView) {
  if (state.applications.length === 0) {
    return 'No applications yet. Click "+ New application" to add your first one.';
  }
  if (state.view === 'interviews' && totalInView === 0) {
    return 'No interviews yet. Change an application to "Interview" to see it here.';
  }
  return 'No applications match your search or filter.';
}

function createRow(application) {
  const row = document.createElement('tr');

  // Company / position with initial avatar
  const avatar = document.createElement('span');
  avatar.className = `avatar avatar-${avatarColor(application.company)}`;
  avatar.textContent = Array.from(application.company)[0].toUpperCase();
  avatar.setAttribute('aria-hidden', 'true');

  const name = document.createElement('div');
  name.className = 'company-name';
  name.append(document.createTextNode(application.company));
  if (application.url && isSafeUrl(application.url)) {
    const link = document.createElement('a');
    link.className = 'offer-link';
    link.href = application.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = 'Open the job offer';
    link.setAttribute('aria-label', `Open the job offer for ${application.company}`);
    link.append(icon('link'));
    name.append(link);
  }

  const position = document.createElement('div');
  position.className = 'position';
  position.textContent = application.position;

  const text = document.createElement('div');
  text.append(name, position);

  const companyCell = document.createElement('div');
  companyCell.className = 'company-cell';
  companyCell.append(avatar, text);

  // Date
  const dateCell = document.createElement('td');
  dateCell.className = 'date-cell';
  dateCell.textContent = formatDate(application.applied_date);

  // Status badge
  const badge = document.createElement('span');
  badge.className = `badge badge-${application.status}`;
  badge.textContent = statusLabel(application.status);

  // Actions
  const label = `${application.company} – ${application.position}`;
  const edit = document.createElement('button');
  edit.type = 'button';
  edit.className = 'icon-button';
  edit.title = 'Edit';
  edit.setAttribute('aria-label', `Edit ${label}`);
  edit.append(icon('edit'));
  edit.addEventListener('click', () => openForm(application));

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'icon-button icon-button-danger';
  remove.title = 'Delete';
  remove.setAttribute('aria-label', `Delete ${label}`);
  remove.append(icon('delete'));
  remove.addEventListener('click', () => openDelete(application));

  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.append(edit, remove);

  const cell = (content) => {
    const td = document.createElement('td');
    td.append(content);
    return td;
  };
  row.append(cell(companyCell), dateCell, cell(badge), cell(actions));
  return row;
}

// ---------- Data ----------

async function loadApplications() {
  try {
    state.applications = await api('/api/applications');
    clearError();
  } catch (error) {
    showError(`Could not load the applications: ${error.message}`);
  } finally {
    el.loading.hidden = true;
    render();
  }
}

// ---------- Add / edit modal ----------

function openForm(application = null) {
  state.editing = application;
  const form = el.form;
  form.reset();
  for (const input of form.querySelectorAll('[aria-invalid]')) input.removeAttribute('aria-invalid');
  el.formError.textContent = '';

  if (application) {
    el.formTitle.textContent = 'Edit application';
    el.formSubmit.textContent = 'Save changes';
    form.elements.company.value = application.company;
    form.elements.position.value = application.position;
    form.elements.url.value = application.url || '';
    form.elements.applied_date.value = application.applied_date || '';
    form.elements.status.value = application.status;
  } else {
    el.formTitle.textContent = 'New application';
    el.formSubmit.textContent = 'Add application';
    form.elements.status.value = 'to_apply';
  }

  el.formDialog.showModal();
  form.elements.company.focus();
}

function validateForm(form) {
  let missing = false;
  for (const name of ['company', 'position']) {
    const input = form.elements[name];
    const empty = input.value.trim() === '';
    input.setAttribute('aria-invalid', String(empty));
    if (empty) missing = true;
  }
  const url = form.elements.url;
  const badUrl = url.value.trim() !== '' && !isSafeUrl(url.value.trim());
  url.setAttribute('aria-invalid', String(badUrl));

  if (missing) return 'Company and position are required.';
  if (badUrl) return 'The URL must start with http:// or https://.';
  return null;
}

async function submitForm(event) {
  event.preventDefault();
  const form = el.form;

  const invalid = validateForm(form);
  if (invalid) {
    el.formError.textContent = invalid;
    form.querySelector('[aria-invalid="true"]').focus();
    return;
  }

  // Empty url / date are sent as "" so that editing can clear them
  const body = {
    company: form.elements.company.value.trim(),
    position: form.elements.position.value.trim(),
    url: form.elements.url.value.trim(),
    applied_date: form.elements.applied_date.value,
    status: form.elements.status.value,
  };

  el.formSubmit.disabled = true;
  el.formError.textContent = '';
  try {
    if (state.editing) {
      await api(`/api/applications/${state.editing.id}`, { method: 'PATCH', body: JSON.stringify(body) });
    } else {
      await api('/api/applications', { method: 'POST', body: JSON.stringify(body) });
    }
    el.formDialog.close();
    await loadApplications();
  } catch (error) {
    el.formError.textContent = `Could not save the application: ${error.message}`;
  } finally {
    el.formSubmit.disabled = false;
  }
}

// ---------- Delete confirmation ----------

function openDelete(application) {
  state.deleting = application;
  el.deleteText.textContent =
    `${application.company} – ${application.position} will be permanently deleted.`;
  el.deleteError.textContent = '';
  el.deleteDialog.showModal();
  el.deleteCancel.focus();
}

async function confirmDelete() {
  el.deleteConfirm.disabled = true;
  el.deleteError.textContent = '';
  try {
    await api(`/api/applications/${state.deleting.id}`, { method: 'DELETE' });
    el.deleteDialog.close();
    await loadApplications();
  } catch (error) {
    el.deleteError.textContent = `Could not delete the application: ${error.message}`;
  } finally {
    el.deleteConfirm.disabled = false;
  }
}

// ---------- Version (from package.json, through /health) ----------

async function loadVersion() {
  try {
    const { version } = await api('/health');
    if (!version) return;
    const versionLine = $('app-version');
    versionLine.textContent = `Version ${version}`;
    versionLine.hidden = false;
  } catch {
    // The version is only informative: keep the line hidden
  }
}

// ---------- Views ----------

function viewFromHash() {
  const name = location.hash.slice(1);
  return Object.hasOwn(VIEWS, name) ? name : 'overview';
}

function changeView() {
  state.view = viewFromHash();
  render();
}

// Close a dialog when clicking on its backdrop (outside the dialog box)
function closeOnBackdrop(dialog) {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    const outside =
      event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
    if (outside) dialog.close();
  });
}

// ---------- Start ----------

fillStatusOptions(el.filter, { includeAll: true });
fillStatusOptions(el.formStatus);

el.newButton.addEventListener('click', () => openForm());
el.form.addEventListener('submit', submitForm);
el.formCancel.addEventListener('click', () => el.formDialog.close());
el.deleteCancel.addEventListener('click', () => el.deleteDialog.close());
el.deleteConfirm.addEventListener('click', confirmDelete);
el.errorClose.addEventListener('click', clearError);
el.filter.addEventListener('change', () => {
  state.statusFilter = el.filter.value;
  render();
});
el.search.addEventListener('input', () => {
  state.search = el.search.value;
  render();
});
window.addEventListener('hashchange', changeView);
closeOnBackdrop(el.formDialog);
closeOnBackdrop(el.deleteDialog);

state.view = viewFromHash();
loadApplications();
loadVersion();
