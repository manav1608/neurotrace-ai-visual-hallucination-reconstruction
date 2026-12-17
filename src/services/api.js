const API_BASE = '';

class ApiService {
  static async fetch(url, options = {}) {
    const fullUrl = url.startsWith('http') ? url : `${API_BASE}${url}`;
    const res = await fetch(fullUrl, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error(err.error || 'Request failed');
    }
    return res.json();
  }

  // Auth
  static getMe() { return this.fetch('/api/auth/me'); }
  static updateMe(data) { return this.fetch('/api/auth/me', { method: 'PUT', body: JSON.stringify(data) }); }

  // Projects
  static getProjects() { return this.fetch('/api/projects'); }
  static getProject(id) { return this.fetch(`/api/projects/${id}`); }
  static createProject(data) { return this.fetch('/api/projects', { method: 'POST', body: JSON.stringify(data) }); }
  static updateProject(id, data) { return this.fetch(`/api/projects/${id}`, { method: 'PUT', body: JSON.stringify(data) }); }
  static deleteProject(id) { return this.fetch(`/api/projects/${id}`, { method: 'DELETE' }); }

  // Images
  static getImages(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.fetch(`/api/images?${query}`);
  }
  static getImage(id) { return this.fetch(`/api/images/${id}`); }

  static async uploadImage(file, data = {}) {
    const formData = new FormData();
    formData.append('image', file);
    Object.entries(data).forEach(([k, v]) => { if (v) formData.append(k, v); });
    const res = await fetch('/api/images/upload', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Upload failed');
    return res.json();
  }

  // Reference-based comparison (Mode A)
  static async compareImages(originalFile, generatedFile, data = {}) {
    const formData = new FormData();
    formData.append('original_image', originalFile);
    formData.append('generated_image', generatedFile);
    Object.entries(data).forEach(([k, v]) => { if (v) formData.append(k, v); });
    const res = await fetch('/api/visual/compare', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Comparison failed');
    return res.json();
  }

  // Reference-free analysis (Mode B)
  static async analyzeImage(generatedFile, data = {}) {
    const formData = new FormData();
    formData.append('generated_image', generatedFile);
    Object.entries(data).forEach(([k, v]) => { if (v) formData.append(k, v); });
    const res = await fetch('/api/visual/analyze', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Analysis failed');
    return res.json();
  }

  // Reconstruction (Feature 2)
  static async reconstructImage(generatedFile, data = {}) {
    const formData = new FormData();
    formData.append('generated_image', generatedFile);
    Object.entries(data).forEach(([k, v]) => { if (v) formData.append(k, v); });
    const res = await fetch('/api/visual/reconstruct', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Reconstruction failed');
    return res.json();
  }

  // Face Reveal (Feature 3)
  static async faceReveal(imageFile, data = {}) {
    const formData = new FormData();
    formData.append('image', imageFile);
    Object.entries(data).forEach(([k, v]) => { if (v) formData.append(k, v); });
    const res = await fetch('/api/visual/face-reveal', { method: 'POST', body: formData });
    if (!res.ok) throw new Error('Face reveal analysis failed');
    return res.json();
  }

  // Sessions
  static getSessions(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.fetch(`/api/sessions?${query}`);
  }
  static getSession(id) { return this.fetch(`/api/sessions/${id}`); }

  // Analytics
  static getAnalyticsOverview() { return this.fetch('/api/analytics/overview'); }
  static getActivity(limit = 50) { return this.fetch(`/api/analytics/activity?limit=${limit}`); }

  // Notifications
  static getNotifications() { return this.fetch('/api/notifications'); }
  static markNotificationRead(id) { return this.fetch(`/api/notifications/${id}/read`, { method: 'PUT' }); }
  static markAllRead() { return this.fetch('/api/notifications/read-all', { method: 'PUT' }); }

  static imageUrl(path) {
    if (!path) return '';
    if (path.startsWith('http')) return path;
    return path;
  }
}

export default ApiService;
