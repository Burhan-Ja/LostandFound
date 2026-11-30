export const CATEGORIES = [
  'Phone',
  'Wallet',
  'Bag',
  'Documents',
  'Keys',
  'Laptop',
  'ID Card',
  'Jewelry',
  'Headphones',
  'Other',
];

export const CATEGORY_EMOJI = {
  Phone: '📱',
  Wallet: '👛',
  Bag: '🎒',
  Documents: '📄',
  Keys: '🔑',
  Laptop: '💻',
  'ID Card': '🪪',
  Jewelry: '⌚',
  Headphones: '🎧',
  Other: '📦',
};

export const POPULAR_AREAS = [
  'Clifton',
  'Gulshan',
  'DHA',
  'University Road',
  'Saddar',
  'PECHS',
  'North Nazimabad',
  'I.I. Chundrigar',
  'Airport',
  'Tariq Road',
];

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}
