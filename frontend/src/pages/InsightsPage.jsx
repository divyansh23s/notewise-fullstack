import { useEffect, useState } from 'react';
import api from '../lib/api';
import { formatDistanceToNow, format } from 'date-fns';
import { BarChart2, FileText, Tag, Sparkles, TrendingUp, Calendar } from 'lucide-react';

export default function InsightsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/insights');
        setData(res.data.data);
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="insights-page">
        <h1 className="page-title">Insights</h1>
        <div className="insights-grid">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="stat-card stat-card--skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (!data) {
    return <div className="insights-page"><p>Failed to load insights.</p></div>;
  }

  const maxActivity = Math.max(
    1,
    ...data.weeklyActivity.map((d) => d.notesCreated + d.notesEdited)
  );

  return (
    <div className="insights-page">
      <h1 className="page-title">Insights</h1>
      <p className="page-subtitle">Your productivity at a glance</p>

      {/* Stat cards */}
      <div className="insights-grid">
        <div className="stat-card">
          <div className="stat-card__icon stat-card__icon--blue">
            <FileText size={22} />
          </div>
          <div>
            <p className="stat-card__label">Total Notes</p>
            <p className="stat-card__value">{data.totalNotes}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__icon stat-card__icon--purple">
            <Sparkles size={22} />
          </div>
          <div>
            <p className="stat-card__label">AI Summaries</p>
            <p className="stat-card__value">{data.aiUsageCount}</p>
            <p className="stat-card__sub">{data.notesWithAI} notes with AI</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__icon stat-card__icon--green">
            <TrendingUp size={22} />
          </div>
          <div>
            <p className="stat-card__label">Total Words</p>
            <p className="stat-card__value">{data.totalWords.toLocaleString()}</p>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-card__icon stat-card__icon--orange">
            <Tag size={22} />
          </div>
          <div>
            <p className="stat-card__label">Unique Tags</p>
            <p className="stat-card__value">{data.topTags.length}</p>
          </div>
        </div>
      </div>

      <div className="insights-body">
        {/* Weekly activity chart */}
        <div className="insight-card">
          <div className="insight-card__header">
            <Calendar size={18} />
            <h2>Weekly Activity</h2>
          </div>
          <div className="activity-chart">
            {data.weeklyActivity.map((day) => {
              const total = day.notesCreated + day.notesEdited;
              const heightPct = Math.round((total / maxActivity) * 100);
              return (
                <div key={day.date} className="activity-chart__col">
                  <div className="activity-chart__bar-wrap">
                    <div
                      className="activity-chart__bar"
                      style={{ height: `${Math.max(heightPct, total > 0 ? 8 : 2)}%` }}
                      title={`Created: ${day.notesCreated}, Edited: ${day.notesEdited}, AI: ${day.aiRequests}`}
                    />
                  </div>
                  <span className="activity-chart__label">
                    {format(new Date(day.date + 'T12:00:00'), 'EEE')}
                  </span>
                  <span className="activity-chart__count">{total || ''}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recently edited */}
        <div className="insight-card">
          <div className="insight-card__header">
            <BarChart2 size={18} />
            <h2>Recently Edited</h2>
          </div>
          {data.recentNotes.length === 0 ? (
            <p className="insight-empty">No recent activity.</p>
          ) : (
            <ul className="recent-list">
              {data.recentNotes.map((n) => (
                <li key={n._id} className="recent-list__item">
                  <span className="recent-list__title">{n.title || 'Untitled'}</span>
                  <span className="recent-list__time">
                    {formatDistanceToNow(new Date(n.updatedAt), { addSuffix: true })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Top tags */}
        <div className="insight-card">
          <div className="insight-card__header">
            <Tag size={18} />
            <h2>Most-Used Tags</h2>
          </div>
          {data.topTags.length === 0 ? (
            <p className="insight-empty">No tags yet.</p>
          ) : (
            <div className="tag-chart">
              {data.topTags.map((t, i) => {
                const widthPct = Math.round((t.count / data.topTags[0].count) * 100);
                return (
                  <div key={t.tag} className="tag-chart__row">
                    <span className="tag-chart__label">#{t.tag}</span>
                    <div className="tag-chart__bar-bg">
                      <div
                        className="tag-chart__bar"
                        style={{ width: `${widthPct}%`, animationDelay: `${i * 60}ms` }}
                      />
                    </div>
                    <span className="tag-chart__count">{t.count}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
