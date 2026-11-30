import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import { CATEGORY_EMOJI, formatDate } from '../lib/constants.js';

export default function ItemDetailPage() {
  const { id } = useParams();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiResult, setAiResult] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadItem() {
      setLoading(true);
      setError('');
      setAiResult(null);
      setAiError('');
      try {
        const res = await apiRequest(`/api/items/${id}`);
        if (active) setItem(res.item);
      } catch (err) {
        if (active) setError(err.message || 'Could not load this report.');
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItem();
    return () => {
      active = false;
    };
  }, [id, isAuthenticated]);

  const isOwner = Boolean(user && item && item.ownerId === user.id);

  async function handleToggleStatus() {
    if (!item) return;
    setActionBusy(true);
    setError('');
    try {
      const nextStatus = item.status === 'returned' ? 'open' : 'returned';
      const res = await apiRequest(`/api/items/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setItem(res.item);
    } catch (err) {
      setError(err.message || 'Could not update status.');
    } finally {
      setActionBusy(false);
    }
  }

  async function handleDelete() {
    if (!item || !window.confirm('Delete this report permanently?')) return;
    setActionBusy(true);
    try {
      await apiRequest(`/api/items/${item.id}`, { method: 'DELETE' });
      navigate('/my-reports');
    } catch (err) {
      setError(err.message || 'Could not delete report.');
      setActionBusy(false);
    }
  }

  async function handleFindMatches() {
    if (!item) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await apiRequest('/api/ai/match', {
        method: 'POST',
        body: { itemId: item.id },
      });
      setAiResult(res);
    } catch (err) {
      setAiError(err.message || 'AI matching failed.');
    } finally {
      setAiLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="empty-state">Loading report details...</div>
      </div>
    );
  }

  if (error && !item) {
    return (
      <div className="page-container">
        <div className="alert alert-error">{error}</div>
        <Link to="/" className="btn btn-outline">
          ← Back to Browse
        </Link>
      </div>
    );
  }

  const emoji = CATEGORY_EMOJI[item.category] || '📦';
  const isLost = item.type === 'lost';
  const isReturned = item.status === 'returned';

  return (
    <div className="page-container">
      <div className="breadcrumb">
        <Link to="/">← Back to all reports</Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="detail-layout">
        <div className="detail-card">
          <div className="detail-header">
            <div className="detail-emoji" aria-hidden="true">
              {emoji}
            </div>
            <div>
              <div className="badge-row">
                <span className={`item-badge ${isLost ? 'badge-lost' : 'badge-found'}`}>
                  {isLost ? 'Lost Item' : 'Found Item'}
                </span>
                <span className={`item-badge ${isReturned ? 'badge-returned' : 'badge-open'}`}>
                  {isReturned ? 'Returned' : 'Open'}
                </span>
                <span className="item-badge badge-category">{item.category}</span>
              </div>
              <h1>{item.title}</h1>
              <p className="detail-subtitle">
                Posted by {item.ownerName} on {formatDate(item.createdAt?.slice(0, 10))}
              </p>
            </div>
          </div>

          <div className="detail-meta-grid">
            <div className="meta-box">
              <span className="meta-label">Area &amp; City</span>
              <strong>
                {item.area}
                {item.city ? `, ${item.city}` : ''}
              </strong>
            </div>
            <div className="meta-box">
              <span className="meta-label">Specific Location</span>
              <strong>{item.location}</strong>
            </div>
            <div className="meta-box">
              <span className="meta-label">Date {isLost ? 'Lost' : 'Found'}</span>
              <strong>{formatDate(item.date)}</strong>
            </div>
            <div className="meta-box">
              <span className="meta-label">Color / Brand</span>
              <strong>{[item.color, item.brand].filter(Boolean).join(' · ') || 'Not specified'}</strong>
            </div>
          </div>

          <div className="detail-section">
            <h3>Description</h3>
            <p>{item.description}</p>
          </div>

          <div className="contact-box">
            <h3>Reporter Contact</h3>
            {isAuthenticated && item.contact ? (
              <p className="contact-value">📞 {item.contact}</p>
            ) : (
              <p className="contact-locked">
                Contact details are hidden to prevent spam.{' '}
                <Link to="/login" state={{ from: `/items/${item.id}` }}>
                  Log in
                </Link>{' '}
                to view contact information.
              </p>
            )}
          </div>

          {isOwner && (
            <div className="owner-actions">
              <Link to={`/items/${item.id}/edit`} className="btn btn-outline">
                ✏️ Edit Report
              </Link>
              <button
                type="button"
                className="btn btn-teal"
                disabled={actionBusy}
                onClick={handleToggleStatus}
              >
                {isReturned ? 'Reopen Report' : '✓ Mark as Returned'}
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                disabled={actionBusy}
                onClick={handleDelete}
              >
                🗑️ Delete
              </button>
            </div>
          )}
        </div>

        <aside className="ai-panel">
          <div className="ai-panel-head">
            <span className="ai-pill">Cloudflare Workers AI</span>
            <h2>AI Match Finder</h2>
            <p>
              Compare this {item.type} {item.category.toLowerCase()} with recent open{' '}
              {isLost ? 'found' : 'lost'} reports in the same category.
            </p>
          </div>

          {isAuthenticated ? (
            <button
              type="button"
              className="btn btn-teal btn-full btn-lg"
              disabled={aiLoading}
              onClick={handleFindMatches}
            >
              {aiLoading ? 'Analyzing reports with AI...' : '✨ Find Possible Matches'}
            </button>
          ) : (
            <Link
              to="/login"
              state={{ from: `/items/${item.id}` }}
              className="btn btn-primary btn-full"
            >
              Log in to Run AI Matching
            </Link>
          )}

          {aiError && <div className="alert alert-error" style={{ marginTop: 14 }}>{aiError}</div>}

          {aiResult && (
            <div className="ai-results">
              <p className="ai-summary">{aiResult.message}</p>

              {aiResult.matches?.length > 0 && (
                <div className="ai-match-list">
                  {aiResult.matches.map((match) => (
                    <Link
                      key={match.item.id}
                      to={`/items/${match.item.id}`}
                      className="ai-match-card"
                    >
                      <div className="ai-match-top">
                        <strong>{match.item.title}</strong>
                        <span className="score-badge">{match.score}% match</span>
                      </div>
                      <p className="ai-reason">{match.reason}</p>
                      <div className="ai-match-meta">
                        <span>📍 {match.item.area}</span>
                        <span>🗓️ {formatDate(match.item.date)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
