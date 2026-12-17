// The one place that talks to the server.

async function request(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? {} : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!res.ok) {
    const e = new Error((data && data.error) || `The server said ${res.status}`);
    e.status = res.status;
    e.data = data;
    throw e;
  }
  return data;
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b === undefined ? {} : b),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
  signIn: (userId) => request('POST', '/api/session', { userId }),
  session: () => request('GET', '/api/session'),
  logout: () => request('POST', '/api/logout', {}),
  health: () => request('GET', '/api/health'),
  meta: () => request('GET', '/api/meta'),
  morning: () => request('GET', '/api/morning'),
  report: () => request('GET', '/api/report'),
  analytics: () => request('GET', '/api/analytics'),
  people: (q) => request('GET', '/api/people' + (q ? '?q=' + encodeURIComponent(q) : '')),
  claim: (id) => request('GET', '/api/claims/' + encodeURIComponent(id)),
  list: (params) => request('GET', '/api/claims' + params),
  patchClaim: (id, body) => request('PATCH', '/api/claims/' + encodeURIComponent(id), body),
  createClaim: (body) => request('POST', '/api/claims', body),
  history: (id) => request('GET', `/api/claims/${encodeURIComponent(id)}/history`),
  notes: (id) => request('GET', `/api/claims/${encodeURIComponent(id)}/notes`),
  addNote: (id, note) => request('POST', `/api/claims/${encodeURIComponent(id)}/notes`, { note }),
  payments: (id) => request('GET', `/api/claims/${encodeURIComponent(id)}/payments`),
  pay: (id, body) => request('POST', `/api/claims/${encodeURIComponent(id)}/payments`, body),
  recover: (id, body) => request('POST', `/api/claims/${encodeURIComponent(id)}/recoveries`, body),
  approve: (pid) => request('POST', `/api/payments/${encodeURIComponent(pid)}/approve`, {}),
  voidPayment: (pid, reason) => request('POST', `/api/payments/${encodeURIComponent(pid)}/void`, { reason }),
  bulk: (body) => request('POST', '/api/claims/bulk', body),
  customers: (q) => request('GET', '/api/customers' + (q ? '?q=' + encodeURIComponent(q) : '')),
  customer: (id) => request('GET', '/api/customers/' + encodeURIComponent(id)),
  policies: (q) => request('GET', '/api/policies' + (q ? '?q=' + encodeURIComponent(q) : '')),
  policy: (id) => request('GET', '/api/policies/' + encodeURIComponent(id)),
  exportUrl: (params) => '/api/export' + params,
  filmReset: () => request('POST', '/api/film/reset', {}),
};

export function listQuery(o = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '' || v === false) continue;
    p.set(k, v === true ? '1' : String(v));
  }
  const s = p.toString();
  return s ? '?' + s : '';
}
