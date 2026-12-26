// The only file that talks to the backend. The login cookie is sent by the
// browser automatically.
async function request(method, path, body) {
  let response;
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('The server cannot be reached. Check that it is running.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || 'Something went wrong. Please try again.');
    error.status = response.status;
    error.fields = data.fields || {};
    throw error;
  }
  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};

// Turns { search: 'lab', status: '' } into "?search=lab", skipping empty values.
export function toQuery(values) {
  const params = new URLSearchParams(Object.entries(values).filter(([, v]) => v !== '' && v != null));
  return params.size ? `?${params}` : '';
}
