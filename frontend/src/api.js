// Small fetch wrapper for the Laravel API. The sign-in token is kept in sessionStorage,
// so closing the browser tab signs the user out.
const TOKEN_KEY = 'clubmanager.token';

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.message || `Request failed (${status})`);
    this.status = status;
    this.body = body || {};
    this.errors = body?.errors || {};
  }
}

let unauthorizedHandler = () => {};
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (t) => sessionStorage.setItem(TOKEN_KEY, t),
  clear: () => sessionStorage.removeItem(TOKEN_KEY),
};

export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(`/api${path}`, window.location.origin);
  Object.entries(query || {}).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = tokenStore.get();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, { message: 'Cannot reach the server. Check that the API is running.' });
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  // FR-02 / NFR-18: an expired or revoked session sends the user back to sign in.
  if (res.status === 401 && path !== '/login') unauthorizedHandler();
  if (!res.ok) {
    if (res.status >= 500) {
      // NFR-14: generic message, no technical details.
      throw new ApiError(res.status, { message: 'Something went wrong on the server. Please try again.' });
    }
    throw new ApiError(res.status, data);
  }
  return data;
}

/** First validation message for a field, if any. */
export function fieldError(error, field) {
  return error?.errors?.[field]?.[0];
}
