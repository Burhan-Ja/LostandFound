import { Link } from 'react-router-dom';
import { CATEGORY_EMOJI, formatDate } from '../lib/constants.js';

export default function ItemCard({ item }) {
  const emoji = CATEGORY_EMOJI[item.category] || '📦';
  const isLost = item.type === 'lost';
  const isReturned = item.status === 'returned';

  return (
    <Link to={`/items/${item.id}`} className="item-card">
      <div className="item-card-img" aria-hidden="true">
        <span>{emoji}</span>
      </div>

      <div className="item-card-body">
        <div className="badge-row">
          <span className={`item-badge ${isLost ? 'badge-lost' : 'badge-found'}`}>
            {isLost ? 'Lost' : 'Found'}
          </span>
          <span className={`item-badge ${isReturned ? 'badge-returned' : 'badge-open'}`}>
            {isReturned ? 'Returned' : 'Open'}
          </span>
        </div>

        <h3 className="item-card-title">{item.title}</h3>

        <div className="item-card-meta">
          <span>
            📍 {item.area}
            {item.city ? `, ${item.city}` : ''}
          </span>
          <span>🗓️ {formatDate(item.date)}</span>
          {(item.brand || item.color) && (
            <span>
              🏷️ {[item.color, item.brand].filter(Boolean).join(' · ')}
            </span>
          )}
        </div>
      </div>

      <div className="item-card-footer">
        <span className="item-category-tag">{item.category}</span>
        <span className="item-view-link">View details →</span>
      </div>
    </Link>
  );
}
