import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import ItemCard from '../components/ItemCard.jsx';
import { apiRequest } from '../lib/api.js';
import { CATEGORIES, POPULAR_AREAS } from '../lib/constants.js';

export default function BrowsePage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [type, setType] = useState('');
  const [category, setCategory] = useState('');
  const [area, setArea] = useState('');
  const [status, setStatus] = useState('open');
  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    async function loadItems() {
      setLoading(true);
      setError('');
      try {
        const params = new URLSearchParams();
        if (type) params.set('type', type);
        if (category) params.set('category', category);
        if (area) params.set('area', area);
        if (status) params.set('status', status);
        if (query) params.set('q', query);

        const qs = params.toString();
        const res = await apiRequest(`/api/items${qs ? `?${qs}` : ''}`);
        if (active) {
          setItems(res.items || []);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Could not load reports.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadItems();
    return () => {
      active = false;
    };
  }, [type, category, area, status, query]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setQuery(searchInput.trim());
  }

  function resetFilters() {
    setType('');
    setCategory('');
    setArea('');
    setStatus('open');
    setSearchInput('');
    setQuery('');
  }

  return (
    <div>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-eyebrow">🏙️ Citywide Lost &amp; Found Registry</div>
          <h1>
            Lost something in the city? <em>Let&apos;s bring it home.</em>
          </h1>
          <p>
            One trusted place for commuters, students, and finders to post reports,
            filter by neighbourhood, and match lost &amp; found items with AI.
          </p>

          <div className="hero-ctas">
            <Link to="/report?type=lost" className="btn-lost">
              📢 I Lost Something
            </Link>
            <Link to="/report?type=found" className="btn-found">
              🤝 I Found Something
            </Link>
          </div>

          <form className="hero-search" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              placeholder="Search phone, wallet, CNIC, keys, area..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search reports"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button type="submit">Search</button>
          </form>
        </div>
      </section>

      <section className="section">
        <div className="section-inner">
          <div className="section-header-row">
            <div className="section-header">
              <h2>Browse Reports</h2>
              <p>
                Filter by lost or found, category, and neighbourhood. Log in to view
                reporter contact info or run AI matching.
              </p>
            </div>
            {(type || category || area || query || status !== 'open') && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={resetFilters}
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="filter-bar">
            <div className="filters" role="group" aria-label="Filter by report type">
              {[
                { value: '', label: 'All' },
                { value: 'lost', label: 'Lost' },
                { value: 'found', label: 'Found' },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  className={`filter-chip ${type === opt.value ? 'active' : ''}`}
                  onClick={() => setType(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="filter-selects">
              <select
                value={area}
                onChange={(e) => setArea(e.target.value)}
                aria-label="Filter by area"
              >
                <option value="">All areas</option>
                {POPULAR_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="open">Open only</option>
                <option value="returned">Returned</option>
                <option value="">All statuses</option>
              </select>
            </div>
          </div>

          {error && <div className="alert alert-error">{error}</div>}

          {loading ? (
            <div className="empty-state">Loading citywide reports...</div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <p>No reports matched your current filters.</p>
              <Link to="/report" className="btn btn-primary" style={{ marginTop: 12 }}>
                Post a report
              </Link>
            </div>
          ) : (
            <div className="items-grid">
              {items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
