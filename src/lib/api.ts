export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    credentials: options.credentials ?? 'same-origin',
    ...options,
    headers,
  });
  let data: any;
  try {
    data = await res.json();
  } catch {
    if (!res.ok) {
      throw new ApiError(`Request failed (${res.status})`, res.status);
    }
    throw new ApiError(`Invalid JSON response from ${url}`, res.status);
  }
  if (!res.ok) {
    throw new ApiError(data.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const publicApi = {
  getHome: () => request<{ hero: any; sections: any[]; settings: Record<string, string> }>('/api/public/home'),
  getSettings: () => request<Record<string, string>>('/api/public/settings'),
  getMovies: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<any>(`/api/public/movies?${sp.toString()}`);
  },
  getMovie: (slug: string) => request<any>(`/api/public/movies/${encodeURIComponent(slug)}`),
  getSeriesList: (params: Record<string, string | number | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') sp.set(k, String(v));
    });
    return request<any>(`/api/public/series?${sp.toString()}`);
  },
  getSeries: (slug: string) => request<any>(`/api/public/series/${encodeURIComponent(slug)}`),
  getSeason: (slug: string, number: string | number) =>
    request<any>(`/api/public/series/${encodeURIComponent(slug)}/seasons/${number}`),
  getCollections: () => request<any>('/api/public/collections'),
  getCollection: (slug: string) => request<any>(`/api/public/collections/${encodeURIComponent(slug)}`),
  getCastList: (params: { q?: string; department?: string }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.department) sp.set('department', params.department);
    return request<any>(`/api/public/cast?${sp.toString()}`);
  },
  getCastDetail: (slug: string) => request<any>(`/api/public/cast/${encodeURIComponent(slug)}`),
  getCategories: () => request<any>('/api/public/categories'),
  getCharacters: (params: { q?: string; category?: string; sort?: string }) => {
    const sp = new URLSearchParams();
    if (params.q) sp.set('q', params.q);
    if (params.category) sp.set('category', params.category);
    if (params.sort) sp.set('sort', params.sort);
    return request<any>(`/api/public/characters?${sp.toString()}`);
  },
  getCharacter: (slug: string) => request<any>(`/api/public/characters/${encodeURIComponent(slug)}`),
  getTimelines: () => request<any>('/api/public/timelines'),
  getTimeline: (slug: string, params?: { phase?: string; type?: string }) => {
    const sp = new URLSearchParams();
    if (params?.phase) sp.set('phase', params.phase);
    if (params?.type) sp.set('type', params.type);
    return request<any>(`/api/public/timelines/${encodeURIComponent(slug)}?${sp.toString()}`);
  },
  getSagas: () => request<any>('/api/public/sagas'),
  getPhases: () => request<any>('/api/public/phases'),
  getPhase: (slug: string) => request<any>(`/api/public/phases/${encodeURIComponent(slug)}`),
  search: (q: string) => request<any>(`/api/public/search?q=${encodeURIComponent(q)}`),
};

export const adminApi = {
  authStatus: () =>
    request<{
      supabaseConfigured: boolean;
      hasServiceRole: boolean;
      needsBootstrap: boolean;
      schemaReady: boolean;
      schemaError?: string;
    }>('/api/admin/auth/status'),
  bootstrap: (body: { email: string; password: string; displayName?: string }) =>
    request<{ token: string; user: any }>('/api/admin/auth/bootstrap', { method: 'POST', body: JSON.stringify(body) }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: any }>('/api/admin/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  restoreSession: () =>
    request<{ token: string; user: any }>('/api/admin/auth/refresh', { method: 'POST' }),
  logout: () =>
    request<{ ok: boolean }>('/api/admin/auth/logout', { method: 'POST' }),
  me: (token: string) => request<{ user: any }>('/api/admin/auth/me', {}, token),

  getProfile: (token: string) => request<any>('/api/admin/profile', {}, token),
  updateProfile: (token: string, body: { display_name?: string; bio?: string | null; avatar_url?: string | null }) =>
    request<any>('/api/admin/profile', { method: 'PUT', body: JSON.stringify(body) }, token),
  createAdminProfile: (token: string, body: { email: string; password: string; display_name: string; role: string; bio?: string | null }) =>
    request<any>('/api/admin/profiles', { method: 'POST', body: JSON.stringify(body) }, token),
  updateAdminProfile: (token: string, id: string, body: { display_name?: string; role?: string; is_active?: boolean; bio?: string | null }) =>
    request<any>(`/api/admin/profiles/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),

  getDashboard: (token: string) => request<any>('/api/admin/dashboard', {}, token),

  getMovies: (token: string, q = '', status = '') =>
    request<any>(`/api/admin/movies?q=${encodeURIComponent(q)}&status=${encodeURIComponent(status)}`, {}, token),
  getMovie: (token: string, id: string) => request<any>(`/api/admin/movies/${id}`, {}, token),
  createMovie: (token: string, body: any) => request<any>('/api/admin/movies', { method: 'POST', body: JSON.stringify(body) }, token),
  updateMovie: (token: string, id: string, body: any) => request<any>(`/api/admin/movies/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteMovie: (token: string, id: string) => request<any>(`/api/admin/movies/${id}`, { method: 'DELETE' }, token),
  bulkMovies: (token: string, ids: string[], action: 'publish' | 'draft' | 'archive') =>
    request<any>('/api/admin/movies/bulk', { method: 'POST', body: JSON.stringify({ ids, action }) }, token),

  getSeries: (token: string) => request<any>('/api/admin/series', {}, token),
  getSeriesOne: (token: string, id: string) => request<any>(`/api/admin/series/${id}`, {}, token),
  createSeries: (token: string, body: any) => request<any>('/api/admin/series', { method: 'POST', body: JSON.stringify(body) }, token),
  updateSeries: (token: string, id: string, body: any) => request<any>(`/api/admin/series/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteSeries: (token: string, id: string) => request<any>(`/api/admin/series/${id}`, { method: 'DELETE' }, token),

  getSeasons: (token: string) => request<any>('/api/admin/seasons', {}, token),
  getEpisodes: (token: string) => request<any>('/api/admin/episodes', {}, token),
  updateEpisode: (token: string, id: string, body: any) => request<any>(`/api/admin/episodes/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),

  getCast: (token: string) => request<any>('/api/admin/cast', {}, token),
  getCastOne: (token: string, id: string) => request<any>(`/api/admin/cast/${id}`, {}, token),
  createCast: (token: string, body: any) => request<any>('/api/admin/cast', { method: 'POST', body: JSON.stringify(body) }, token),
  updateCast: (token: string, id: string, body: any) => request<any>(`/api/admin/cast/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteCast: (token: string, id: string) => request<any>(`/api/admin/cast/${id}`, { method: 'DELETE' }, token),

  getCharacters: (token: string) => request<any>('/api/admin/characters', {}, token),
  getCharacter: (token: string, id: string) => request<any>(`/api/admin/characters/${id}`, {}, token),
  createCharacter: (token: string, body: any) => request<any>('/api/admin/characters', { method: 'POST', body: JSON.stringify(body) }, token),
  updateCharacter: (token: string, id: string, body: any) => request<any>(`/api/admin/characters/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteCharacter: (token: string, id: string) => request<any>(`/api/admin/characters/${id}`, { method: 'DELETE' }, token),
  addCharacterAppearance: (token: string, charId: string, body: any) =>
    request<any>(`/api/admin/characters/${charId}/appearances`, { method: 'POST', body: JSON.stringify(body) }, token),
  deleteCharacterAppearance: (token: string, charId: string, appId: string) =>
    request<any>(`/api/admin/characters/${charId}/appearances/${appId}`, { method: 'DELETE' }, token),

  getCategories: (token: string) => request<any>('/api/admin/categories', {}, token),
  createCategory: (token: string, body: any) => request<any>('/api/admin/categories', { method: 'POST', body: JSON.stringify(body) }, token),
  updateCategory: (token: string, id: string, body: any) => request<any>(`/api/admin/categories/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteCategory: (token: string, id: string) => request<any>(`/api/admin/categories/${id}`, { method: 'DELETE' }, token),

  getCollections: (token: string) => request<any>('/api/admin/collections', {}, token),
  getCollection: (token: string, id: string) => request<any>(`/api/admin/collections/${id}`, {}, token),
  createCollection: (token: string, body: any) => request<any>('/api/admin/collections', { method: 'POST', body: JSON.stringify(body) }, token),
  updateCollection: (token: string, id: string, body: any) => request<any>(`/api/admin/collections/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteCollection: (token: string, id: string) => request<any>(`/api/admin/collections/${id}`, { method: 'DELETE' }, token),

  getTimelines: (token: string) => request<any>('/api/admin/timelines', {}, token),
  getTimeline: (token: string, id: string) => request<any>(`/api/admin/timelines/${id}`, {}, token),
  createTimeline: (token: string, body: any) => request<any>('/api/admin/timelines', { method: 'POST', body: JSON.stringify(body) }, token),
  updateTimeline: (token: string, id: string, body: any) => request<any>(`/api/admin/timelines/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteTimeline: (token: string, id: string) => request<any>(`/api/admin/timelines/${id}`, { method: 'DELETE' }, token),

  getPhases: (token: string) => request<any>('/api/admin/phases', {}, token),
  createPhase: (token: string, body: any) => request<any>('/api/admin/phases', { method: 'POST', body: JSON.stringify(body) }, token),
  updatePhase: (token: string, id: string, body: any) => request<any>(`/api/admin/phases/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deletePhase: (token: string, id: string) => request<any>(`/api/admin/phases/${id}`, { method: 'DELETE' }, token),

  getSagas: (token: string) => request<any>('/api/admin/sagas', {}, token),
  createSaga: (token: string, body: any) => request<any>('/api/admin/sagas', { method: 'POST', body: JSON.stringify(body) }, token),
  updateSaga: (token: string, id: string, body: any) => request<any>(`/api/admin/sagas/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteSaga: (token: string, id: string) => request<any>(`/api/admin/sagas/${id}`, { method: 'DELETE' }, token),

  getHomepage: (token: string) => request<any>('/api/admin/homepage', {}, token),
  createHomepageSection: (token: string, body: any) => request<any>('/api/admin/homepage/sections', { method: 'POST', body: JSON.stringify(body) }, token),
  updateHomepageSection: (token: string, id: string, body: any) => request<any>(`/api/admin/homepage/sections/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  reorderHomepage: (token: string, orderedIds: string[]) => request<any>('/api/admin/homepage/reorder', { method: 'POST', body: JSON.stringify({ orderedIds }) }, token),
  deleteHomepageSection: (token: string, id: string) => request<any>(`/api/admin/homepage/sections/${id}`, { method: 'DELETE' }, token),

  getMedia: (token: string) => request<any>('/api/admin/media', {}, token),
  uploadMedia: (token: string, body: any) => request<any>('/api/admin/media', { method: 'POST', body: JSON.stringify(body) }, token),
  deleteMedia: (token: string, id: string) => request<any>(`/api/admin/media/${id}`, { method: 'DELETE' }, token),

  getSettings: (token: string) => request<any>('/api/admin/settings', {}, token),
  updateSettings: (token: string, body: Record<string, string>) => request<any>('/api/admin/settings', { method: 'PUT', body: JSON.stringify(body) }, token),
  getActivity: (token: string) => request<any>('/api/admin/activity', {}, token),

  tmdbStatus: (token: string) => request<any>('/api/admin/tmdb/status', {}, token),
  tmdbSearch: (token: string, type: 'movie' | 'tv' | 'person', query: string) =>
    request<any>(`/api/admin/tmdb/search?type=${type}&query=${encodeURIComponent(query)}`, {}, token),
  tmdbPreview: (token: string, type: 'movie' | 'tv' | 'person', tmdbId: number) =>
    request<any>(`/api/admin/tmdb/preview/${type}/${tmdbId}`, {}, token),
  tmdbImport: (token: string, body: any) => request<any>('/api/admin/tmdb/import', { method: 'POST', body: JSON.stringify(body) }, token),

  syncDashboard: (token: string) => request<any>('/api/admin/sync/dashboard', {}, token),
  syncRun: (token: string, body: { scope?: string; entityId?: string }) =>
    request<any>('/api/admin/sync/run', { method: 'POST', body: JSON.stringify(body) }, token),
  syncResolve: (token: string, body: { overrideId: string; resolution: 'keep_override' | 'accept_tmdb' }) =>
    request<any>('/api/admin/sync/resolve', { method: 'POST', body: JSON.stringify(body) }, token),
};
