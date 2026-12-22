async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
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
  getQuestions: () => request('/api/questions'),
  addQuestion: (payload) =>
    request('/api/questions', { method: 'POST', body: JSON.stringify(payload) }),
  resetUsedQuestions: () =>
    request('/api/questions/reset-used', { method: 'POST' }),
  deleteQuestion: (id) =>
    request(`/api/questions/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  getPapers: () => request('/api/papers'),
  generatePaper: (payload) =>
    request('/api/papers/generate', { method: 'POST', body: JSON.stringify(payload) }),
  updatePaper: (id, payload) =>
    request(`/api/papers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  rephrasePaperQuestion: (paperId, questionId, isAlternative = false) =>
    request(`/api/papers/${encodeURIComponent(paperId)}/rephrase`, {
      method: 'POST',
      body: JSON.stringify({ questionId, isAlternative }),
    }),
  swapPaperQuestion: (paperId, questionId, seenTexts = [], isAlternative = false) =>
    request(`/api/papers/${encodeURIComponent(paperId)}/swap`, {
      method: 'POST',
      body: JSON.stringify({ questionId, seenTexts, isAlternative }),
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
