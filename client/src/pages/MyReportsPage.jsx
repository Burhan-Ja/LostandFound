import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../lib/api.js';
import { CATEGORY_EMOJI, formatDate } from '../lib/constants.js';

export default function MyReportsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  async function fetchMine() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest('/api/items/mine');
      setItems(res.items || []);
    } catch (err) {
      setError(err.message || 'Could not load your reports.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMine();
  }, []);

  async function toggleStatus(item) {
    setBusyId(item.id);
    setError('');
    try {
      const nextStatus = item.status === 'returned' ? 'open' : 'returned';
      const res = await apiRequest(`/api/items/${item.id}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.item : it)));
    } catch (err) {
      setError(err.message || 'Failed to update status.');
    } finally {
      setBusyId('');
    }
  }

  async function deleteItem(id) {
    if (!window.confirm('Delete this report permanently?')) return;
    setBusyId(id);
    setError('');
    try {
      await apiRequest(`/api/items/${id}`, { method: 'DELETE' });
      setItems((prev) => prev.filter((it) => it.id !== id));
    } catch (err) {
      setError(err.message || 'Failed to delete report.');
    } finally {
      setBusyId('');
    }
  }

  const openCount = items.filter((i) => i.status === 'open').length;
  const returnedCount = items.filter((i) => i.status === 'returned').length;

  return (
    <div className="page-container">
      <div className="page-header-row">
        <div>
          <h1>My Reports</h1>
          <p className="page-subtitle">
            Manage your lost and found listings, run AI matching, or mark items as returned.
          </p>
        </div>
        <Link to="/report" className="btn btn-primary">
          + New Report
        </Link>
      </div>

      <div className="mini-stats">
        <div className="mini-stat-card">
          <span>Total Reports</span>
          <strong>{items.length}</strong>
        </div>
        <div className="mini-stat-card">
          <span>Open</span>
          <strong>{openCount}</strong>
        </div>
        <div className="mini-stat-card">
          <span>Returned</span>
          <strong>{returnedCount}</strong>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="empty-state">Loading your reports...</div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <p>You haven&apos;t posted any lost or found reports yet.</p>
          <Link to="/report" className="btn btn-primary" style={{ marginTop: 12 }}>
            Post Your First Report
          </Link>
        </div>
      ) : (
        <div className="reports-list">
          {items.map((item) => (
            <div key={item.id} className="report-row-card">
              <div className="report-row-main">
                <div className="report-row-icon" aria-hidden="true">
                  {CATEGORY_EMOJI[item.category] || '📦'}
                </div>
                <div>
                  <div className="badge-row">
                    <span
                      className={`item-badge ${
                        item.type === 'lost' ? 'badge-lost' : 'badge-found'
                      }`}
                    >
                      {item.type === 'lost' ? 'Lost' : 'Found'}
                    </span>
                    <span
                      className={`item-badge ${
                        item.status === 'returned' ? 'badge-returned' : 'badge-open'
                      }`}
                    >
                      {item.status === 'returned' ? 'Returned' : 'Open'}
                    </span>
                  </div>
                  <Link to={`/items/${item.id}`} className="report-row-title">
                    {item.title}
                  </Link>
                  <p className="report-row-meta">
                    {item.category} · {item.area} · {formatDate(item.date)}
                  </p>
                </div>
              </div>

              <div className="report-row-actions">
                <Link to={`/items/${item.id}`} className="btn btn-teal btn-sm">
                  ✨ AI Matches
                </Link>
                <Link to={`/items/${item.id}/edit`} className="btn btn-outline btn-sm">
                  Edit
                </Link>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={busyId === item.id}
                  onClick={() => toggleStatus(item)}
                >
                  {item.status === 'returned' ? 'Reopen' : 'Mark Returned'}
                </button>
                <button
                  type="button"
                  className="btn btn-danger-outline btn-sm"
                  disabled={busyId === item.id}
                  onClick={() => deleteItem(item.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
