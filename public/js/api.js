async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  let body = options.body;

  if (body && !(body instanceof FormData) && typeof body !== 'string') {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }

  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers,
    body,
  });

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json() : null;

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const api = {
  getMeta: () => request('/api/meta'),
  getMe: () => request('/api/auth/me'),
  setupOwner: (payload) => request('/api/auth/setup', { method: 'POST', body: payload }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  updateAccount: (payload) => request('/api/auth/account', { method: 'PUT', body: payload }),

  getCourses: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    const query = qs.toString();
    return request(`/api/courses${query ? `?${query}` : ''}`);
  },
  getCourse: (id) => request(`/api/courses/${id}`),
  submitReview: (courseId, payload) =>
    request(`/api/courses/${courseId}/reviews`, { method: 'POST', body: payload }),
  getMyRatings: () => request('/api/my-ratings'),

  getAdminStats: () => request('/api/admin/stats'),
  detectUrl: (url) => request('/api/utils/detect-url', { method: 'POST', body: { url } }),
  createCourse: (payload) => request('/api/courses', { method: 'POST', body: payload }),
  updateCourse: (id, payload) => request(`/api/courses/${id}`, { method: 'PUT', body: payload }),
  deleteCourse: (id) => request(`/api/courses/${id}`, { method: 'DELETE' }),
  uploadCoverNew: (file) => {
    const fd = new FormData();
    fd.append('cover', file);
    return request('/api/upload-cover', { method: 'POST', body: fd });
  },
  uploadCourseCover: (courseId, file) => {
    const fd = new FormData();
    fd.append('cover', file);
    return request(`/api/courses/${courseId}/cover`, { method: 'POST', body: fd });
  },
  addCourseItem: (courseId, formData) =>
    request(`/api/courses/${courseId}/items`, { method: 'POST', body: formData }),
  updateCourseItem: (itemId, payload) =>
    request(`/api/items/${itemId}`, { method: 'PUT', body: payload }),
  deleteCourseItem: (itemId) => request(`/api/items/${itemId}`, { method: 'DELETE' }),
  reorderCourseItems: (courseId, orderedIds) =>
    request(`/api/courses/${courseId}/items/reorder`, { method: 'POST', body: { orderedIds } }),
  deleteReview: (reviewId) => request(`/api/reviews/${reviewId}`, { method: 'DELETE' }),
};
