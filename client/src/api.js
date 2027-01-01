const BROWSER_VOTER_KEY = 'csa_browser_voter_id';
const ADMIN_PASSCODE_KEY = 'csa_admin_passcode';

function getBrowserVoterId() {
  let id = localStorage.getItem(BROWSER_VOTER_KEY);
  if (!id) {
    id = `guest_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
    localStorage.setItem(BROWSER_VOTER_KEY, id);
  }
  return id;
}

export function getSavedAdminPasscode() {
  return sessionStorage.getItem(ADMIN_PASSCODE_KEY) || '';
}

export function saveAdminPasscode(passcode) {
  if (passcode) {
    sessionStorage.setItem(ADMIN_PASSCODE_KEY, passcode);
  } else {
    sessionStorage.removeItem(ADMIN_PASSCODE_KEY);
  }
}

export function buildAuthHeaders(extra = {}) {
  const tgInitData = window.Telegram?.WebApp?.initData || '';
  const headers = {
    ...extra,
    'x-browser-voter-id': getBrowserVoterId()
  };
  if (tgInitData) {
    headers['x-telegram-init-data'] = tgInitData;
  }
  const passcode = getSavedAdminPasscode();
  if (passcode) {
    headers['x-admin-passcode'] = passcode;
  }
  return headers;
}

async function handleJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchSession() {
  const res = await fetch(`/api/session?_t=${Date.now()}`, {
    headers: buildAuthHeaders(),
    cache: 'no-store'
  });
  return handleJson(res);
}

export async function verifyAdminPasscode(passcode) {
  const res = await fetch('/api/admin/verify', {
    method: 'POST',
    headers: buildAuthHeaders({
      'Content-Type': 'application/json',
      'x-admin-passcode': passcode
    })
  });
  return handleJson(res);
}

export async function fetchProjects({ search = '', category = 'All' } = {}) {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (category && category !== 'All') params.set('category', category);
  params.set('_t', String(Date.now()));
  const res = await fetch(`/api/projects?${params.toString()}`, {
    headers: buildAuthHeaders(),
    cache: 'no-store'
  });
  return handleJson(res);
}

export async function voteForProject(projectId) {
  const res = await fetch(`/api/projects/${projectId}/vote`, {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' })
  });
  return handleJson(res);
}

export async function fetchAdminOverview() {
  const res = await fetch(`/api/admin/overview?_t=${Date.now()}`, {
    headers: buildAuthHeaders(),
    cache: 'no-store'
  });
  return handleJson(res);
}

export async function updateAdminSettings(payload) {
  const res = await fetch('/api/admin/settings', {
    method: 'POST',
    headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
  });
  return handleJson(res);
}

export async function createAdminProject(formData) {
  const res = await fetch('/api/admin/projects', {
    method: 'POST',
    headers: buildAuthHeaders(),
    body: formData
  });
  return handleJson(res);
}

export async function updateAdminProject(id, formData) {
  const res = await fetch(`/api/admin/projects/${id}`, {
    method: 'PUT',
    headers: buildAuthHeaders(),
    body: formData
  });
  return handleJson(res);
}

export async function deleteAdminProject(id) {
  const res = await fetch(`/api/admin/projects/${id}`, {
    method: 'DELETE',
    headers: buildAuthHeaders()
  });
  return handleJson(res);
}
