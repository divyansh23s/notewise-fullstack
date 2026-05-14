import { create } from 'zustand';
import api from '../lib/api';

export const useNotesStore = create((set, get) => ({
  notes: [],
  currentNote: null,
  loading: false,
  saving: false,
  error: null,
  pagination: { total: 0, page: 1, pages: 1 },

  // ── Fetch list ────────────────────────────────────────────────────────────
  fetchNotes: async (params = {}) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get('/notes', { params });
      set({ notes: data.data, pagination: data.pagination, loading: false });
    } catch (err) {
      set({ error: err.response?.data?.message || 'Failed to load notes', loading: false });
    }
  },

  // ── Fetch single ──────────────────────────────────────────────────────────
  fetchNote: async (id) => {
    set({ loading: true, error: null });
    try {
      const { data } = await api.get(`/notes/${id}`);
      set({ currentNote: data.data, loading: false });
      return data.data;
    } catch (err) {
      set({ error: err.response?.data?.message || 'Note not found', loading: false });
      return null;
    }
  },

  // ── Create ────────────────────────────────────────────────────────────────
  createNote: async (payload = {}) => {
    try {
      const { data } = await api.post('/notes', payload);
      set((s) => ({ notes: [data.data, ...s.notes] }));
      return data.data;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to create note');
    }
  },

  // ── Update (auto-save) ────────────────────────────────────────────────────
  updateNote: async (id, updates) => {
    set({ saving: true });
    try {
      const { data } = await api.patch(`/notes/${id}`, updates);
      set((s) => ({
        saving: false,
        notes: s.notes.map((n) => (n._id === id ? { ...n, ...data.data } : n)),
        currentNote: s.currentNote?._id === id ? data.data : s.currentNote,
      }));
      return data.data;
    } catch (err) {
      set({ saving: false });
      throw new Error(err.response?.data?.message || 'Failed to save note');
    }
  },

  // ── Delete ────────────────────────────────────────────────────────────────
  deleteNote: async (id) => {
    try {
      await api.delete(`/notes/${id}`);
      set((s) => ({
        notes: s.notes.filter((n) => n._id !== id),
        currentNote: s.currentNote?._id === id ? null : s.currentNote,
      }));
    } catch (err) {
      throw new Error(err.response?.data?.message || 'Failed to delete note');
    }
  },

  // ── Generate AI Summary ───────────────────────────────────────────────────
  generateSummary: async (id) => {
    try {
      const { data } = await api.post(`/notes/${id}/generate-summary`);
      set((s) => ({
        currentNote: s.currentNote?._id === id ? data.data.note : s.currentNote,
        notes: s.notes.map((n) => (n._id === id ? { ...n, aiSummary: data.data.note.aiSummary } : n)),
      }));
      return data.data;
    } catch (err) {
      throw new Error(err.response?.data?.message || 'AI generation failed');
    }
  },

  // ── Share ─────────────────────────────────────────────────────────────────
  shareNote: async (id) => {
    const { data } = await api.post(`/notes/${id}/share`);
    set((s) => ({
      notes: s.notes.map((n) => (n._id === id ? { ...n, isPublic: true, shareId: data.shareId } : n)),
      currentNote: s.currentNote?._id === id
        ? { ...s.currentNote, isPublic: true, shareId: data.shareId }
        : s.currentNote,
    }));
    return data;
  },

  unshareNote: async (id) => {
    await api.delete(`/notes/${id}/share`);
    set((s) => ({
      notes: s.notes.map((n) => (n._id === id ? { ...n, isPublic: false, shareId: null } : n)),
      currentNote: s.currentNote?._id === id
        ? { ...s.currentNote, isPublic: false, shareId: null }
        : s.currentNote,
    }));
  },

  setCurrentNote: (note) => set({ currentNote: note }),
  clearCurrentNote: () => set({ currentNote: null }),
}));
