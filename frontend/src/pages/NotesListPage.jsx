import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotesStore } from '../store/notesStore';
import { Search, Filter, Tag, Archive, Plus, Trash2, Clock } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';

const CATEGORIES = ['All', 'General', 'Work', 'Personal', 'Learning', 'Ideas', 'Archive'];

export default function NotesListPage() {
  const { notes, loading, fetchNotes, createNote, deleteNote, pagination } = useNotesStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [category, setCategory] = useState('All');
  const [showArchived, setShowArchived] = useState(false);
  const [tagInput, setTagInput] = useState('');
  const [allTags, setAllTags] = useState([]);

  const load = useCallback((params = {}) => {
    fetchNotes({
      q: params.q ?? search,
      tags: (params.tags ?? selectedTags).join(','),
      category: (params.category ?? category) === 'All' ? '' : (params.category ?? category),
      archived: params.archived ?? showArchived,
      sort: 'updatedAt',
      order: 'desc',
    });
  }, [search, selectedTags, category, showArchived, fetchNotes]);

  useEffect(() => { load(); }, []);

  // Collect all unique tags from loaded notes
  useEffect(() => {
    const tags = new Set();
    notes.forEach((n) => n.tags?.forEach((t) => tags.add(t)));
    setAllTags([...tags]);
  }, [notes]);

  const handleSearch = (val) => {
    setSearch(val);
    load({ q: val });
  };

  const toggleTag = (tag) => {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(next);
    load({ tags: next });
  };

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    load({ category: cat });
  };

  const handleNewNote = async () => {
    try {
      const note = await createNote({ title: 'Untitled Note', content: '' });
      navigate(`/notes/${note._id}`);
    } catch {
      toast.error('Could not create note');
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!confirm('Delete this note?')) return;
    try {
      await deleteNote(id);
      toast.success('Note deleted');
    } catch {
      toast.error('Failed to delete note');
    }
  };

  return (
    <div className="notes-list-page">
      {/* Header */}
      <div className="notes-list__header">
        <div>
          <h1 className="page-title">My Notes</h1>
          <p className="page-subtitle">{pagination.total} note{pagination.total !== 1 ? 's' : ''}</p>
        </div>
        <button className="btn btn--primary" onClick={handleNewNote} id="new-note-btn">
          <Plus size={16} /> New Note
        </button>
      </div>

      {/* Search + Filters */}
      <div className="notes-list__filters">
        <div className="search-box">
          <Search size={16} className="search-box__icon" />
          <input
            id="search-input"
            className="search-box__input"
            placeholder="Search notes..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>

        <div className="filter-row">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              className={`chip ${category === cat ? 'chip--active' : ''}`}
              onClick={() => handleCategoryChange(cat)}
            >
              {cat}
            </button>
          ))}
          <button
            className={`chip ${showArchived ? 'chip--active' : ''}`}
            onClick={() => {
              setShowArchived(!showArchived);
              load({ archived: !showArchived });
            }}
          >
            <Archive size={13} /> Archived
          </button>
        </div>

        {allTags.length > 0 && (
          <div className="tag-filter">
            <Tag size={13} className="tag-filter__icon" />
            {allTags.slice(0, 12).map((tag) => (
              <button
                key={tag}
                className={`tag ${selectedTags.includes(tag) ? 'tag--active' : ''}`}
                onClick={() => toggleTag(tag)}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notes grid */}
      {loading ? (
        <div className="notes-list__loading">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="note-card note-card--skeleton" />
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="notes-list__empty">
          <div className="empty-icon">📝</div>
          <h3>No notes found</h3>
          <p>{search ? 'Try a different search term.' : 'Create your first note!'}</p>
          {!search && (
            <button className="btn btn--primary" onClick={handleNewNote}>
              <Plus size={16} /> Create Note
            </button>
          )}
        </div>
      ) : (
        <div className="notes-grid">
          {notes.map((note) => (
            <div
              key={note._id}
              className={`note-card ${note.isArchived ? 'note-card--archived' : ''}`}
              onClick={() => navigate(`/notes/${note._id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && navigate(`/notes/${note._id}`)}
            >
              <div className="note-card__header">
                <h3 className="note-card__title">{note.title || 'Untitled'}</h3>
                <button
                  className="note-card__delete"
                  onClick={(e) => handleDelete(e, note._id)}
                  title="Delete note"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {note.tags?.length > 0 && (
                <div className="note-card__tags">
                  {note.tags.slice(0, 3).map((t) => (
                    <span key={t} className="tag">#{t}</span>
                  ))}
                  {note.tags.length > 3 && (
                    <span className="tag tag--more">+{note.tags.length - 3}</span>
                  )}
                </div>
              )}

              <div className="note-card__meta">
                <span className="note-card__category">{note.category}</span>
                {note.aiSummary && <span className="note-card__ai-badge">✦ AI</span>}
                {note.isPublic && <span className="note-card__public-badge">🌐</span>}
              </div>

              <div className="note-card__footer">
                <Clock size={12} />
                <span>{formatDistanceToNow(new Date(note.updatedAt), { addSuffix: true })}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
