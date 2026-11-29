// JobTrack frontend: plain JavaScript using the /api/applications API.
// User data is only inserted with textContent / DOM properties, never innerHTML.

const STATUSES = [
  { value: 'to_apply', label: 'To apply' },
  { value: 'applied', label: 'Applied' },
  { value: 'interview', label: 'Interview' },
  { value: 'offer', label: 'Offer' },
  { value: 'rejected', label: 'Rejected' },
];

const elements = {
  error: document.getElementById('error'),
  errorMessage: document.getElementById('error-message'),
  errorClose: document.getElementById('error-close'),
  form: document.getElementById('add-form'),
  formMessage: document.getElementById('form-message'),
  addStatus: document.getElementById('add-status'),
  filter: document.getElementById('status-filter'),
  count: document.getElementById('count'),
  loading: document.getElementById('loading'),
  empty: document.getElementById('empty'),
  table: document.getElementById('table'),
  rows: document.getElementById('rows'),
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

function createStatusOptions(select, { includeAll = false } = {}) {
  if (includeAll) select.append(new Option('All', ''));
  for (const status of STATUSES) {
    select.append(new Option(status.label, status.value));
  }
}

function formatDate(isoDate) {
  if (!isoDate) return '—';
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString(undefined, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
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

function showError(message) {
  elements.errorMessage.textContent = message;
  elements.error.hidden = false;
}

function clearError() {
  elements.error.hidden = true;
  elements.errorMessage.textContent = '';
}

function createBadge(status) {
  const badge = document.createElement('span');
  badge.className = `badge badge-${status}`;
  badge.textContent = statusLabel(status);
  return badge;
}

function createCell(label, content) {
  const cell = document.createElement('td');
  cell.dataset.label = label;
  if (content instanceof Node) {
    cell.append(content);
  } else {
    cell.textContent = content;
  }
  return cell;
}

function createButton(text, className, onClick) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

// ---------- Rendering ----------

function renderList(applications) {
  elements.loading.hidden = true;
  elements.rows.replaceChildren();

  const filter = elements.filter.value;
  elements.count.textContent = `(${applications.length})`;

  if (applications.length === 0) {
    elements.table.hidden = true;
    elements.empty.hidden = false;
    elements.empty.textContent = filter
      ? `No applications with the status "${statusLabel(filter)}".`
      : 'No applications yet. Add your first one above.';
    return;
  }

  elements.empty.hidden = true;
  elements.table.hidden = false;
  for (const application of applications) {
    elements.rows.append(createRow(application));
  }
}

function createRow(application) {
  const row = document.createElement('tr');

  const company = createCell('Company', application.company);
  company.classList.add('company');

  let offer = '—';
  if (application.url && isSafeUrl(application.url)) {
    offer = document.createElement('a');
    offer.href = application.url;
    offer.target = '_blank';
    offer.rel = 'noopener noreferrer';
    offer.textContent = 'View offer';
  }

  const statusCell = createCell('Status', createBadge(application.status));

  row.append(
    company,
    createCell('Position', application.position),
    createCell('Offer', offer),
    createCell('Applied', formatDate(application.applied_date)),
    statusCell,
    createCell('Actions', createActions(application, statusCell)),
  );
  return row;
}

function createActions(application, statusCell) {
  const actions = document.createElement('div');
  actions.className = 'actions';

  const select = document.createElement('select');
  select.setAttribute('aria-label', `Change status for ${application.company}`);
  createStatusOptions(select);
  select.value = application.status;
  select.addEventListener('change', () => changeStatus(application, select, statusCell));

  const deleteButton = createButton('Delete', 'button button-small button-danger', () =>
    askDeleteConfirmation(application, actions, select, deleteButton),
  );

  actions.append(select, deleteButton);
  return actions;
}

// Two-step delete: the Delete button is replaced by "Delete?" Yes / Cancel
function askDeleteConfirmation(application, actions, select, deleteButton) {
  const text = document.createElement('span');
  text.className = 'confirm-text';
  text.textContent = 'Delete?';

  const cancel = createButton('Cancel', 'button button-small', () => {
    actions.replaceChildren(select, deleteButton);
    deleteButton.focus();
  });
  const confirm = createButton('Yes, delete', 'button button-small button-danger-solid', async () => {
    confirm.disabled = true;
    cancel.disabled = true;
    try {
      await api(`/api/applications/${application.id}`, { method: 'DELETE' });
      clearError();
      await loadApplications();
    } catch (error) {
      showError(`Could not delete the application: ${error.message}`);
      actions.replaceChildren(select, deleteButton);
    }
  });

  actions.replaceChildren(text, confirm, cancel);
  cancel.focus();
}

// ---------- Actions ----------

async function loadApplications() {
  const status = elements.filter.value;
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  try {
    const applications = await api(`/api/applications${query}`);
    renderList(applications);
  } catch (error) {
    elements.loading.hidden = true;
    showError(`Could not load the applications: ${error.message}`);
  }
}

async function changeStatus(application, select, statusCell) {
  const previous = application.status;
  const next = select.value;
  select.disabled = true;

  try {
    const updated = await api(`/api/applications/${application.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    clearError();
    application.status = updated.status;

    // With a filter active, the row may no longer belong in the list
    if (elements.filter.value && elements.filter.value !== updated.status) {
      await loadApplications();
      return;
    }
    statusCell.replaceChildren(createBadge(updated.status));
  } catch (error) {
    select.value = previous;
    showError(`Could not update the status: ${error.message}`);
  } finally {
    select.disabled = false;
  }
}

function validateForm(form) {
  let valid = true;
  for (const name of ['company', 'position']) {
    const input = form.elements[name];
    const empty = input.value.trim() === '';
    input.setAttribute('aria-invalid', String(empty));
    if (empty) valid = false;
  }
  const url = form.elements.url;
  const badUrl = url.value.trim() !== '' && !isSafeUrl(url.value.trim());
  url.setAttribute('aria-invalid', String(badUrl));

  if (!valid) return 'Company and position are required.';
  if (badUrl) return 'The URL must start with http:// or https://.';
  return null;
}

async function addApplication(event) {
  event.preventDefault();
  const form = elements.form;
  const message = elements.formMessage;

  const invalid = validateForm(form);
  if (invalid) {
    message.textContent = invalid;
    message.classList.add('is-error');
    return;
  }

  const body = {
    company: form.elements.company.value.trim(),
    position: form.elements.position.value.trim(),
    status: form.elements.status.value,
  };
  if (form.elements.url.value.trim()) body.url = form.elements.url.value.trim();
  if (form.elements.applied_date.value) body.applied_date = form.elements.applied_date.value;

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  message.classList.remove('is-error');
  message.textContent = 'Saving…';

  try {
    const created = await api('/api/applications', { method: 'POST', body: JSON.stringify(body) });
    clearError();
    form.reset();
    elements.addStatus.value = 'to_apply';
    message.textContent = `Added ${created.company} – ${created.position}.`;
    form.elements.company.focus();
    await loadApplications();
  } catch (error) {
    message.textContent = '';
    showError(`Could not add the application: ${error.message}`);
  } finally {
    submit.disabled = false;
  }
}

// ---------- Start ----------

createStatusOptions(elements.addStatus);
elements.addStatus.value = 'to_apply';
createStatusOptions(elements.filter, { includeAll: true });

elements.form.addEventListener('submit', addApplication);
elements.filter.addEventListener('change', loadApplications);
elements.errorClose.addEventListener('click', clearError);

loadApplications();
