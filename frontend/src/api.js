export const SESSION_KEY = 'gather.session';

export function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY));
    return typeof value?.token === 'string' &&
      value.user?._id &&
      ['user', 'admin'].includes(value.user.role)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  try {
    if (session) sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* The current in-memory session still works when browser storage is unavailable. */
  }
}

export function createApi(token, onExpired) {
  return async function request(path, { method = 'GET', body, signal, stream } = {}) {
    let response;
    try {
      response = await fetch(`/api${path}`, {
        method,
        headers: {
          ...(stream ? { Accept: 'text/event-stream' } : {}),
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal,
      });
    } catch (error) {
      if (error.name === 'AbortError') throw error;
      throw new Error(
        'We could not connect to the server. Please check your connection and try again.',
      );
    }
    if (stream && response.ok) return response.body;
    if (response.status === 204) return null;
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && token) onExpired?.();
      const error = new Error(data.error || 'Something went wrong. Please try again.');
      error.status = response.status;
      throw error;
    }
    return data;
  };
}
