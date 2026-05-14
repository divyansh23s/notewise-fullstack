import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../lib/api';
import ReactMarkdown from 'react-markdown';
import { format } from 'date-fns';
import { FileText, Tag, Calendar, User } from 'lucide-react';

export default function SharedNotePage() {
  const { shareId } = useParams();
  const [note, setNote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/shared/${shareId}`);
        setNote(data.data);
      } catch (err) {
        setError(err.response?.data?.message || 'Note not found');
      } finally {
        setLoading(false);
      }
    })();
  }, [shareId]);

  if (loading) {
    return (
      <div className="shared-page shared-page--loading">
        <div className="spinner spinner--lg" />
        <p>Loading shared note…</p>
      </div>
    );
  }

  if (error || !note) {
    return (
      <div className="shared-page shared-page--error">
        <div className="shared-error-icon">🔒</div>
        <h1>Note Not Available</h1>
        <p>{error || 'This note is private or no longer exists.'}</p>
        <a href="/login" className="btn btn--primary">Open NoteWise</a>
      </div>
    );
  }

  return (
    <div className="shared-page">
      {/* Header brand */}
      <div className="shared-brand">
        <span className="shared-brand__logo">✦ NoteWise</span>
        <a href="/signup" className="btn btn--primary btn--sm">Try NoteWise Free</a>
      </div>

      <div className="shared-note">
        {/* Meta */}
        <div className="shared-note__meta">
          {note.category && (
            <span className="shared-note__category">{note.category}</span>
          )}
          <span className="shared-note__author">
            <User size={13} /> {note.owner?.name || 'Anonymous'}
          </span>
          <span className="shared-note__date">
            <Calendar size={13} />
            {format(new Date(note.updatedAt), 'MMMM d, yyyy')}
          </span>
        </div>

        {/* Title */}
        <h1 className="shared-note__title">{note.title || 'Untitled Note'}</h1>

        {/* Tags */}
        {note.tags?.length > 0 && (
          <div className="shared-note__tags">
            <Tag size={13} />
            {note.tags.map((t) => (
              <span key={t} className="tag">#{t}</span>
            ))}
          </div>
        )}

        {/* AI Summary banner */}
        {note.aiSummary?.summary && (
          <div className="shared-note__ai-banner">
            <div className="shared-note__ai-banner-title">✦ AI Summary</div>
            <p>{note.aiSummary.summary}</p>
            {note.aiSummary.actionItems?.length > 0 && (
              <ul className="shared-note__ai-actions">
                {note.aiSummary.actionItems.map((item, i) => (
                  <li key={i}>▸ {item}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Content */}
        <div className="shared-note__content">
          {note.content ? (
            <ReactMarkdown>{note.content}</ReactMarkdown>
          ) : (
            <p className="shared-note__empty">This note has no content.</p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="shared-footer">
        <p>Created with <strong>✦ NoteWise</strong> — Your AI-powered note workspace</p>
        <a href="/signup" className="btn btn--primary btn--sm">Get started free</a>
      </div>
    </div>
  );
}
