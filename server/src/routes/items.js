import { Hono } from 'hono';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import {
  ALLOWED_CATEGORIES,
  ALLOWED_STATUSES,
  ALLOWED_TYPES,
  cleanText,
  escapeRegex,
  isValidObjectId,
  parseJsonBody,
  validateItemPayload,
} from '../utils/validate.js';

const items = new Hono();

export function serializeItem(doc, viewer) {
  return {
    id: doc._id.toString(),
    ownerId: doc.ownerId ? doc.ownerId.toString() : null,
    ownerName: doc.ownerName || 'Community member',
    type: doc.type,
    title: doc.title,
    category: doc.category,
    color: doc.color || '',
    brand: doc.brand || '',
    description: doc.description,
    location: doc.location,
    area: doc.area,
    city: doc.city || 'Karachi',
    date: doc.date,
    // Contact details are only visible to authenticated users
    contact: viewer ? doc.contact : null,
    status: doc.status || 'open',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

items.get('/', optionalAuth, async (c) => {
  const viewer = c.get('user');
  const type = cleanText(c.req.query('type')).toLowerCase();
  const category = cleanText(c.req.query('category'));
  const area = cleanText(c.req.query('area'));
  const city = cleanText(c.req.query('city'));
  const status = cleanText(c.req.query('status')).toLowerCase();
  const q = cleanText(c.req.query('q'));

  const filter = {};

  if (type) {
    if (!ALLOWED_TYPES.includes(type)) {
      return c.json({ error: `Invalid type filter. Allowed: ${ALLOWED_TYPES.join(', ')}.` }, 400);
    }
    filter.type = type;
  }

  if (category) {
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return c.json({ error: `Invalid category filter.` }, 400);
    }
    filter.category = category;
  }

  if (status) {
    if (!ALLOWED_STATUSES.includes(status)) {
      return c.json({ error: `Invalid status filter. Allowed: ${ALLOWED_STATUSES.join(', ')}.` }, 400);
    }
    filter.status = status;
  }

  if (area) {
    filter.area = { $regex: escapeRegex(area), $options: 'i' };
  }

  if (city) {
    filter.city = { $regex: escapeRegex(city), $options: 'i' };
  }

  if (q) {
    const pattern = escapeRegex(q);
    filter.$or = [
      { title: { $regex: pattern, $options: 'i' } },
      { description: { $regex: pattern, $options: 'i' } },
      { brand: { $regex: pattern, $options: 'i' } },
      { color: { $regex: pattern, $options: 'i' } },
      { area: { $regex: pattern, $options: 'i' } },
      { location: { $regex: pattern, $options: 'i' } },
    ];
  }

  const db = await getDb(c);
  const docs = await db
    .collection('items')
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .toArray();

  return c.json({ items: docs.map((doc) => serializeItem(doc, viewer)) });
});

items.get('/mine', requireAuth, async (c) => {
  const user = c.get('user');
  if (!isValidObjectId(user.id)) {
    return c.json({ error: 'Invalid user identifier in token.' }, 400);
  }

  const db = await getDb(c);
  const docs = await db
    .collection('items')
    .find({ ownerId: new ObjectId(user.id) })
    .sort({ createdAt: -1 })
    .toArray();

  return c.json({ items: docs.map((doc) => serializeItem(doc, user)) });
});

items.get('/:id', optionalAuth, async (c) => {
  const id = c.req.param('id');
  if (!isValidObjectId(id)) {
    return c.json({ error: 'Invalid item ID format.' }, 400);
  }

  const db = await getDb(c);
  const doc = await db.collection('items').findOne({ _id: new ObjectId(id) });
  if (!doc) {
    return c.json({ error: 'Item report not found.' }, 404);
  }

  return c.json({ item: serializeItem(doc, c.get('user')) });
});

items.post('/', requireAuth, async (c) => {
  const user = c.get('user');
  if (!isValidObjectId(user.id)) {
    return c.json({ error: 'Invalid user identifier in token.' }, 400);
  }

  const body = await parseJsonBody(c);
  const { data, error } = validateItemPayload(body, { partial: false });
  if (error) {
    return c.json({ error }, 400);
  }

  const db = await getDb(c);
  const owner = await db.collection('users').findOne(
    { _id: new ObjectId(user.id) },
    { projection: { name: 1 } }
  );
  if (!owner) {
    return c.json({ error: 'Account no longer exists. Please log in again.' }, 401);
  }

  const now = new Date().toISOString();
  const doc = {
    ...data,
    ownerId: new ObjectId(user.id),
    ownerName: owner?.name || user.name || 'Community member',
    status: 'open',
    createdAt: now,
    updatedAt: now,
  };

  const result = await db.collection('items').insertOne(doc);
  return c.json({ item: serializeItem({ ...doc, _id: result.insertedId }, user) }, 201);
});

items.put('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  if (!isValidObjectId(id)) {
    return c.json({ error: 'Invalid item ID format.' }, 400);
  }

  const user = c.get('user');
  const body = await parseJsonBody(c);
  const { data, error } = validateItemPayload(body, { partial: true });
  if (error) {
    return c.json({ error }, 400);
  }

  const db = await getDb(c);
  const itemsCol = db.collection('items');
  const itemId = new ObjectId(id);

  const existing = await itemsCol.findOne({ _id: itemId });
  if (!existing) {
    return c.json({ error: 'Item report not found.' }, 404);
  }

  if (existing.ownerId?.toString() !== user.id) {
    return c.json({ error: 'Forbidden: you can only edit your own reports.' }, 403);
  }

  const updates = { ...data, updatedAt: new Date().toISOString() };
  await itemsCol.updateOne({ _id: itemId }, { $set: updates });

  const updated = await itemsCol.findOne({ _id: itemId });
  return c.json({ item: serializeItem(updated, user) });
});

items.delete('/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  if (!isValidObjectId(id)) {
    return c.json({ error: 'Invalid item ID format.' }, 400);
  }

  const user = c.get('user');
  const db = await getDb(c);
  const itemsCol = db.collection('items');
  const itemId = new ObjectId(id);

  const existing = await itemsCol.findOne({ _id: itemId });
  if (!existing) {
    return c.json({ error: 'Item report not found.' }, 404);
  }

  if (existing.ownerId?.toString() !== user.id) {
    return c.json({ error: 'Forbidden: you can only delete your own reports.' }, 403);
  }

  await itemsCol.deleteOne({ _id: itemId });
  return c.json({ message: 'Item report deleted.' });
});

export default items;
