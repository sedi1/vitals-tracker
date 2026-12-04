const API_BASE =
  import.meta.env.VITE_API_BASE_URL || 'https://vitals-tracker-api-uk4e.onrender.com';

const TOKEN_KEY = 'vitals_auth_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export async function apiFetch(endpoint, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers,
    credentials: 'include'
  });

  if (response.status === 401) {
    setToken('');
  }

  return response;
}

export async function login(username, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Login failed.');
  }

  if (data.token) {
    setToken(data.token);
  }

  return data.user;
}

export async function logout() {
  try {
    await apiFetch('/api/auth/logout', { method: 'POST' });
  } finally {
    setToken('');
  }
}

export async function fetchCurrentUser() {
  if (!getToken()) {
    return null;
  }
  const res = await apiFetch('/api/auth/me', { method: 'GET' });
  if (!res.ok) {
    return null;
  }
  const data = await res.json();
  return data.user;
}

export async function fetchPatients() {
  const res = await apiFetch('/api/patients', { method: 'GET' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load patients.');
  }
  return data;
}

export async function fetchPatientReadings(patientId) {
  const res = await apiFetch(`/api/patients/${patientId}/readings`, { method: 'GET' });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to load readings.');
  }
  return data;
}

export async function createPatientReading(patientId, payload) {
  const res = await apiFetch(`/api/patients/${patientId}/readings`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to save reading.');
  }
  return data;
}
