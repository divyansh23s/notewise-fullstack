import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useNotesStore } from '../store/notesStore';
import ReactMarkdown from 'react-markdown';
import toast from 'react-hot-toast';
import {
  Save, Sparkles, Share2, Archive, Trash2, Tag, X,
  Eye, Edit3, Copy, ExternalLink, Lock, ChevronDown
} from 'lucide-react';

const CATEGORIES = ['General', 'Work', 'Personal', 'Learning', 'Ideas'];
const AUTOSAVE_DELAY = 1500;

export default function NoteEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { fetchNote, updateNote, deleteNote, generateSummary, shareNote, unshareNote, saving } = useNotesStore();

  const [note, setNote] = useState(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState([]);
  const [category, setCategory] = useState('General');
  const [tagInput, setTagInput] = useState('');
  const [preview, setPreview] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null);
  const [shareLoading, setShareLoading] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [showSharePanel, setShowSharePanel] = useState(false);
  const [showCatDropdown, setShowCatDropdown] = useState(false);
  const autoSaveTimer = useRef(null);
  const dirty = useRef(false);

  // Load note on mount
  useEffect(() => {
    (async () => {
      const n = await fetchNote(id);
      if (!n) { navigate('/notes'); return; }
      setNote(n);
      setTitle(n.title || '');
      setContent(n.content || '');
      setTags(n.tags || []);
      setCategory(n.category || 'General');
      if (n.aiSummary) setAiResult(n.aiSummary);
      if (n.shareId && n.isPublic) {
        setShareUrl(`${window.location.origin}/shared/${n.shareId}`);
      }
    })();
  }, [id]);

  // Auto-save
  const scheduleAutoSave = useCallback((updates) => {
    dirty.current = true;
    clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(async () => {
      try {
        await updateNote(id, updates);
        dirty.current = false;
      } catch {
        toast.error('Auto-save failed');
      }
    }, AUTOSAVE_DELAY);
  }, [id, updateNote]);

  const handleTitleChange = (e) => {
    setTitle(e.target.value);
    scheduleAutoSave({ title: e.target.value, content, tags, category });
  };

  const handleContentChange = (e) => {
    setContent(e.target.value);
    scheduleAutoSave({ title, content: e.target.value, tags, category });
  };

  const handleCategoryChange = (cat) => {
    setCategory(cat);
    setShowCatDropdown(false);
    scheduleAutoSave({ title, content, tags, category: cat });
  };

  // Tags
  const addTag = (e) => {
    if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
      e.preventDefault();
      const newTag = tagInput.trim().toLowerCase().replace(/\s+/g, '-');
      if (!tags.includes(newTag) && tags.length < 10) {
        const next = [...tags, newTag];
        setTags(next);
        scheduleAutoSave({ title, content, tags: next, category });
      }
      setTagInput('');
    }
  };

  const removeTag = (tag) => {
    const next = tags.filter((t) => t !== tag);
    setTags(next);
    scheduleAutoSave({ title, content, tags: next, category });
  };

  // Manual save
  const handleManualSave = async () => {
    clearTimeout(autoSaveTimer.current);
    try {
      await updateNote(id, { title, content, tags, category });
      toast.success('Saved!');
    } catch {
      toast.error('Save failed');
    }
  };

  // AI Summary
  const handleGenerateSummary = async () => {
    if (content.trim().length < 10) {
      toast.error('Write more content before generating a summary.');
      return;
    }
    // Save first
    await updateNote(id, { title, content, tags, category });
    setAiLoading(true);
    try {
      const res = await generateSummary(id);
      setAiResult({
        summary: res.summary,
        actionItems: res.action_items,
        suggestedTitle: res.suggested_title,
      });
      toast.success('AI summary generated! ✦');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setAiLoading(false);
    }
  };

  // Archive
  const handleArchive = async () => {
    const isArchived = !note.isArchived;
    await updateNote(id, { isArchived });
    setNote((n) => ({ ...n, isArchived }));
    toast.success(isArchived ? 'Note archived' : 'Note unarchived');
  };

  // Delete
  const handleDelete = async () => {
    if (!confirm('Permanently delete this note?')) return;
    await deleteNote(id);
    toast.success('Note deleted');
    navigate('/notes');
  };

  // Share
  const handleShare = async () => {
    setShareLoading(true);
    try {
      const res = await shareNote(id);
      setShareUrl(res.shareUrl);
      setNote((n) => ({ ...n, isPublic: true, shareId: res.shareId }));
      setShowSharePanel(true);
      toast.success('Share link generated!');
    } catch {
      toast.error('Failed to generate share link');
    } finally {
      setShareLoading(false);
    }
  };

  const handleUnshare = async () => {
    await unshareNote(id);
    setShareUrl('');
    setNote((n) => ({ ...n, isPublic: false, shareId: null }));
    setShowSharePanel(false);
    toast.success('Note is now private');
  };

  const copyShareUrl = () => {
    navigator.clipboard.writeText(shareUrl);
    toast.success('Link copied!');
  };

  if (!note) {
    return (
      <div className="editor-loading">
        <div className="spinner spinner--lg" />
      </div>
    );
  }

  return (
    <div className="editor-page">
      {/* Toolbar */}
      <div className="editor-toolbar">
        <div className="editor-toolbar__left">
          <button className="btn btn--ghost btn--sm" onClick={() => navigate('/notes')}>
            ← Back
          </button>
          <span className="editor-save-status">
            {saving ? '⟳ Saving…' : '✓ Saved'}
          </span>
        </div>

        <div className="editor-toolbar__right">
          <button
            className={`btn btn--ghost btn--sm ${preview ? 'btn--active' : ''}`}
            onClick={() => setPreview(!preview)}
            title="Toggle preview (Ctrl+P)"
          >
            {preview ? <Edit3 size={15} /> : <Eye size={15} />}
            {preview ? 'Edit' : 'Preview'}
          </button>

          <button
            className="btn btn--ai btn--sm"
            onClick={handleGenerateSummary}
            disabled={aiLoading}
            id="generate-summary-btn"
          >
            <Sparkles size={15} />
            {aiLoading ? 'Generating…' : 'AI Summary'}
          </button>

          <button className="btn btn--ghost btn--sm" onClick={handleManualSave} title="Save (Ctrl+S)">
            <Save size={15} /> Save
          </button>

          <button
            className="btn btn--ghost btn--sm"
            onClick={note.isPublic ? () => setShowSharePanel(true) : handleShare}
            disabled={shareLoading}
            id="share-btn"
          >
            <Share2 size={15} /> {note.isPublic ? 'Shared' : 'Share'}
          </button>

          <button
            className="btn btn--ghost btn--sm"
            onClick={handleArchive}
            title={note.isArchived ? 'Unarchive' : 'Archive'}
          >
            <Archive size={15} />
          </button>

          <button className="btn btn--danger btn--sm" onClick={handleDelete} title="Delete">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      {/* Share panel */}
      {showSharePanel && shareUrl && (
        <div className="share-panel">
          <div className="share-panel__header">
            <span>🌐 Public share link</span>
            <button onClick={() => setShowSharePanel(false)}><X size={16} /></button>
          </div>
          <div className="share-panel__url">
            <input readOnly value={shareUrl} className="form-input form-input--sm" />
            <button className="btn btn--ghost btn--sm" onClick={copyShareUrl}>
              <Copy size={14} />
            </button>
            <a href={shareUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
              <ExternalLink size={14} />
            </a>
          </div>
          <button className="btn btn--danger btn--sm" onClick={handleUnshare}>
            <Lock size={14} /> Make Private
          </button>
        </div>
      )}

      <div className="editor-body">
        {/* Main editor */}
        <div className="editor-main">
          {/* Title */}
          <input
            className="editor-title"
            value={title}
            onChange={handleTitleChange}
            placeholder="Untitled Note"
            id="note-title-input"
          />

          {/* Meta row: category + tags */}
          <div className="editor-meta">
            {/* Category dropdown */}
            <div className="cat-dropdown">
              <button
                className="cat-dropdown__btn"
                onClick={() => setShowCatDropdown(!showCatDropdown)}
              >
                {category} <ChevronDown size={13} />
              </button>
              {showCatDropdown && (
                <div className="cat-dropdown__menu">
                  {CATEGORIES.map((c) => (
                    <button
                      key={c}
                      className={`cat-dropdown__item ${category === c ? 'cat-dropdown__item--active' : ''}`}
                      onClick={() => handleCategoryChange(c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Tags */}
            <div className="tag-editor">
              <Tag size={13} />
              {tags.map((t) => (
                <span key={t} className="tag tag--removable">
                  #{t}
                  <button onClick={() => removeTag(t)}><X size={10} /></button>
                </span>
              ))}
              <input
                className="tag-editor__input"
                placeholder="Add tag…"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={addTag}
              />
            </div>
          </div>

          {/* Editor / Preview */}
          {preview ? (
            <div className="editor-preview">
              {content ? (
                <ReactMarkdown>{content}</ReactMarkdown>
              ) : (
                <p className="editor-preview__empty">Nothing to preview yet.</p>
              )}
            </div>
          ) : (
            <textarea
              id="note-content-textarea"
              className="editor-textarea"
              value={content}
              onChange={handleContentChange}
              placeholder="Start writing… (Markdown supported)"
              spellCheck
            />
          )}
        </div>

        {/* AI Sidebar */}
        {aiResult && (
          <div className="ai-panel">
            <div className="ai-panel__header">
              <Sparkles size={16} />
              <span>AI Summary</span>
              <button onClick={() => setAiResult(null)} className="ai-panel__close">
                <X size={14} />
              </button>
            </div>

            {aiResult.suggestedTitle && (
              <div className="ai-panel__section">
                <p className="ai-panel__label">Suggested Title</p>
                <p className="ai-panel__text ai-panel__text--title">{aiResult.suggestedTitle}</p>
                <button
                  className="btn btn--ghost btn--xs"
                  onClick={() => {
                    setTitle(aiResult.suggestedTitle);
                    scheduleAutoSave({ title: aiResult.suggestedTitle, content, tags, category });
                  }}
                >
                  Use this title
                </button>
              </div>
            )}

            {aiResult.summary && (
              <div className="ai-panel__section">
                <p className="ai-panel__label">Summary</p>
                <p className="ai-panel__text">{aiResult.summary}</p>
              </div>
            )}

            {aiResult.actionItems?.length > 0 && (
              <div className="ai-panel__section">
                <p className="ai-panel__label">Action Items</p>
                <ul className="ai-panel__actions">
                  {aiResult.actionItems.map((item, i) => (
                    <li key={i} className="ai-panel__action-item">
                      <span className="ai-panel__bullet">▸</span> {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
