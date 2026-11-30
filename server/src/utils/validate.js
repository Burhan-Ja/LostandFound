import { ObjectId } from 'mongodb';

export const ALLOWED_TYPES = ['lost', 'found'];

export const ALLOWED_CATEGORIES = [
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

export const ALLOWED_STATUSES = ['open', 'returned'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export function isValidEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim());
}

export function isValidObjectId(id) {
  return typeof id === 'string' && ObjectId.isValid(id) && new ObjectId(id).toString() === id;
}

export function isValidPastOrTodayDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_RE.test(dateStr)) {
    return { valid: false, error: 'Date must be in YYYY-MM-DD format.' };
  }
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return { valid: false, error: 'Date is not a valid calendar date.' };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (dateStr > today) {
    return { valid: false, error: 'Date cannot be in the future.' };
  }
  return { valid: true };
}

export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function parseJsonBody(c) {
  try {
    return await c.req.json();
  } catch {
    return null;
  }
}

export function validateItemPayload(body, { partial = false } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'Request body must be a JSON object.' };
  }

  const data = {};

  if (!partial || body.type !== undefined) {
    const type = cleanText(body.type).toLowerCase();
    if (!ALLOWED_TYPES.includes(type)) {
      return { error: `type must be one of: ${ALLOWED_TYPES.join(', ')}.` };
    }
    data.type = type;
  }

  if (!partial || body.title !== undefined) {
    const title = cleanText(body.title);
    if (title.length < 3 || title.length > 120) {
      return { error: 'title is required and must be between 3 and 120 characters.' };
    }
    data.title = title;
  }

  if (!partial || body.category !== undefined) {
    const category = cleanText(body.category);
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return { error: `category must be one of: ${ALLOWED_CATEGORIES.join(', ')}.` };
    }
    data.category = category;
  }

  if (!partial || body.area !== undefined) {
    const area = cleanText(body.area);
    if (area.length < 2 || area.length > 80) {
      return { error: 'area is required and must be between 2 and 80 characters.' };
    }
    data.area = area;
  }

  if (!partial || body.location !== undefined) {
    const location = cleanText(body.location);
    if (location.length < 2 || location.length > 160) {
      return { error: 'location is required and must be between 2 and 160 characters.' };
    }
    data.location = location;
  }

  if (!partial || body.date !== undefined) {
    const date = cleanText(body.date);
    const check = isValidPastOrTodayDate(date);
    if (!check.valid) {
      return { error: check.error };
    }
    data.date = date;
  }

  if (!partial || body.description !== undefined) {
    const description = cleanText(body.description);
    if (description.length < 10 || description.length > 1000) {
      return { error: 'description is required and must be between 10 and 1000 characters.' };
    }
    data.description = description;
  }

  if (!partial || body.contact !== undefined) {
    const contact = cleanText(body.contact);
    if (contact.length < 4 || contact.length > 120) {
      return { error: 'contact is required and must be between 4 and 120 characters.' };
    }
    data.contact = contact;
  }

  if (body.color !== undefined) {
    const color = cleanText(body.color);
    if (color.length > 40) {
      return { error: 'color must be 40 characters or fewer.' };
    }
    data.color = color;
  } else if (!partial) {
    data.color = '';
  }

  if (body.brand !== undefined) {
    const brand = cleanText(body.brand);
    if (brand.length > 60) {
      return { error: 'brand must be 60 characters or fewer.' };
    }
    data.brand = brand;
  } else if (!partial) {
    data.brand = '';
  }

  if (body.city !== undefined) {
    const city = cleanText(body.city);
    if (city.length > 60) {
      return { error: 'city must be 60 characters or fewer.' };
    }
    data.city = city || 'Karachi';
  } else if (!partial) {
    data.city = 'Karachi';
  }

  if (partial && body.status !== undefined) {
    const status = cleanText(body.status).toLowerCase();
    if (!ALLOWED_STATUSES.includes(status)) {
      return { error: `status must be one of: ${ALLOWED_STATUSES.join(', ')}.` };
    }
    data.status = status;
  }

  if (partial && Object.keys(data).length === 0) {
    return { error: 'Provide at least one field to update.' };
  }

  return { data };
}
