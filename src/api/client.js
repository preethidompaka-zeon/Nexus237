function getAuthHeaders() {
  try {
    const token = localStorage.getItem('papergen_auth_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/api/health'),
  getAuthRoles: () => request('/api/auth/roles'),
  loginRole: (email) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email }) }),
  getQuestions: () => request('/api/questions'),
  addQuestion: (payload) =>
    request('/api/questions', { method: 'POST', body: JSON.stringify(payload) }),
  resetUsedQuestions: () =>
    request('/api/questions/reset-used', { method: 'POST' }),
  deleteQuestion: (id) =>
    request(`/api/questions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPapers: () => request('/api/papers'),
  getAnalytics: () => request('/api/analytics'),
  restorePaperVersion: (paperId, version) =>
    request(`/api/papers/${encodeURIComponent(paperId)}/restore`, {
      method: 'POST',
      body: JSON.stringify({ version }),
    }),
  analyzeSyllabus: (payload) =>
    request('/api/syllabus/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  parseBlueprint: (payload) =>
    request('/api/blueprint/parse', { method: 'POST', body: JSON.stringify(payload) }),
  generatePaper: (payload) =>
    request('/api/papers/generate', { method: 'POST', body: JSON.stringify(payload) }),
  updatePaper: (id, payload) =>
    request(`/api/papers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  rephrasePaperQuestion: (paperId, questionId, isAlternative = false, setLabel = 'A') =>
    request(`/api/papers/${encodeURIComponent(paperId)}/rephrase`, {
      method: 'POST',
      body: JSON.stringify({ questionId, isAlternative, setLabel }),
    }),
  swapPaperQuestion: (paperId, questionId, seenTexts = [], isAlternative = false, setLabel = 'A') =>
    request(`/api/papers/${encodeURIComponent(paperId)}/swap`, {
      method: 'POST',
      body: JSON.stringify({ questionId, seenTexts, isAlternative, setLabel }),
    }),
  finalizePaper: (paperId) =>
    request(`/api/papers/${encodeURIComponent(paperId)}/finalize`, {
      method: 'POST',
    }),
  uploadFile: async (formData) => {
    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || `Upload failed (${response.status})`);
    }
    return data;
  },
};
