import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';
import { CATEGORIES, POPULAR_AREAS, todayIsoDate } from '../lib/constants.js';

export default function ReportPage() {
  const { id } = useParams();
  const isEditing = Boolean(id);
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get('type') === 'found' ? 'found' : 'lost';

  const { user } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    type: initialType,
    title: '',
    category: 'Phone',
    color: '',
    brand: '',
    city: user?.city || 'Karachi',
    area: '',
    location: '',
    date: todayIsoDate(),
    contact: user?.phone || user?.email || '',
    description: '',
    status: 'open',
  });

  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) {
      setForm((prev) => ({
        ...prev,
        type: searchParams.get('type') === 'found' ? 'found' : prev.type,
      }));
      return;
    }

    let active = true;
    async function loadItem() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest(`/api/items/${id}`);
        if (!active) return;
        const item = res.item;
        if (item.ownerId !== user?.id) {
          setError('You can only edit reports that you created.');
          return;
        }
        setForm({
          type: item.type,
          title: item.title,
          category: item.category,
          color: item.color || '',
          brand: item.brand || '',
          city: item.city || 'Karachi',
          area: item.area,
          location: item.location,
          date: item.date,
          contact: item.contact || '',
          description: item.description,
          status: item.status || 'open',
        });
      } catch (err) {
        if (active) setError(err.message || 'Could not load report.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadItem();
    return () => {
      active = false;
    };
  }, [id, isEditing, user?.id, searchParams]);

  function updateField(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (form.title.trim().length < 3) {
      setError('Item title must be at least 3 characters.');
      return;
    }
    if (form.area.trim().length < 2 || form.location.trim().length < 2) {
      setError('Please specify both the area and exact location.');
      return;
    }
    if (!form.date || form.date > todayIsoDate()) {
      setError('Please select a valid date (cannot be in the future).');
      return;
    }
    if (form.contact.trim().length < 4) {
      setError('Please provide a phone number or email so the owner/finder can reach you.');
      return;
    }
    if (form.description.trim().length < 10) {
      setError('Please write a helpful description (at least 10 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        type: form.type,
        title: form.title.trim(),
        category: form.category,
        color: form.color.trim(),
        brand: form.brand.trim(),
        city: form.city.trim() || 'Karachi',
        area: form.area.trim(),
        location: form.location.trim(),
        date: form.date,
        contact: form.contact.trim(),
        description: form.description.trim(),
        ...(isEditing ? { status: form.status } : {}),
      };

      const res = isEditing
        ? await apiRequest(`/api/items/${id}`, { method: 'PUT', body: payload })
        : await apiRequest('/api/items', { method: 'POST', body: payload });

      navigate(`/items/${res.item.id}`);
    } catch (err) {
      setError(err.message || 'Could not save report.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="page-container">
        <div className="empty-state">Loading report form...</div>
      </div>
    );
  }

  return (
    <div className="page-container">
      <div className="form-card">
        <h2>{isEditing ? 'Edit Item Report' : 'Post a Lost or Found Report'}</h2>
        <p>
          Include clear public details so AI matching can connect lost and found reports.
          Avoid posting private serial numbers publicly.
        </p>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label>Report type</label>
            <div className="type-toggle">
              <button
                type="button"
                className={`type-btn ${form.type === 'lost' ? 'active-lost' : ''}`}
                onClick={() => updateField('type', 'lost')}
              >
                📢 I Lost This
              </button>
              <button
                type="button"
                className={`type-btn ${form.type === 'found' ? 'active-found' : ''}`}
                onClick={() => updateField('type', 'found')}
              >
                🤝 I Found This
              </button>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="item-title">Item title</label>
              <input
                id="item-title"
                type="text"
                placeholder="e.g. Black Samsung Galaxy S23"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="item-category">Category</label>
              <select
                id="item-category"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="item-color">Color</label>
              <input
                id="item-color"
                type="text"
                placeholder="e.g. Black, Brown, Silver"
                value={form.color}
                onChange={(e) => updateField('color', e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="item-brand">Brand / Make</label>
              <input
                id="item-brand"
                type="text"
                placeholder="e.g. Samsung, Apple, Wildcraft"
                value={form.brand}
                onChange={(e) => updateField('brand', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="item-area">Neighbourhood / Area</label>
              <input
                id="item-area"
                type="text"
                list="area-suggestions"
                placeholder="e.g. Clifton, Gulshan, DHA"
                value={form.area}
                onChange={(e) => updateField('area', e.target.value)}
                required
              />
              <datalist id="area-suggestions">
                {POPULAR_AREAS.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label htmlFor="item-city">City</label>
              <input
                id="item-city"
                type="text"
                placeholder="Karachi"
                value={form.city}
                onChange={(e) => updateField('city', e.target.value)}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="item-location">Specific landmark / spot</label>
              <input
                id="item-location"
                type="text"
                placeholder="e.g. Near Boat Basin food street"
                value={form.location}
                onChange={(e) => updateField('location', e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="item-date">Date {form.type === 'lost' ? 'lost' : 'found'}</label>
              <input
                id="item-date"
                type="date"
                max={todayIsoDate()}
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="item-contact">Contact details (shown only to logged-in users)</label>
            <input
              id="item-contact"
              type="text"
              placeholder="Phone number or email address"
              value={form.contact}
              onChange={(e) => updateField('contact', e.target.value)}
              required
            />
            <div className="form-hint">
              Hidden from public visitors and never sent to the AI model.
            </div>
          </div>

          {isEditing && (
            <div className="form-group">
              <label htmlFor="item-status">Report status</label>
              <select
                id="item-status"
                value={form.status}
                onChange={(e) => updateField('status', e.target.value)}
              >
                <option value="open">Open</option>
                <option value="returned">Returned</option>
              </select>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="item-description">Description</label>
            <textarea
              id="item-description"
              placeholder="Describe appearance, case/cover, visible markings, or where it was left..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              required
            />
          </div>

          <div className="form-actions">
            <Link to={isEditing ? `/items/${id}` : '/'} className="btn btn-outline">
              Cancel
            </Link>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
