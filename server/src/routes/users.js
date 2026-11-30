import { Hono } from 'hono';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { cleanText, isValidEmail, isValidObjectId, parseJsonBody } from '../utils/validate.js';

const users = new Hono();
const BCRYPT_ROUNDS = 8;

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    city: user.city || 'Karachi',
    phone: user.phone || '',
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

users.use('*', requireAuth);

users.get('/me', async (c) => {
  const authUser = c.get('user');
  if (!isValidObjectId(authUser.id)) {
    return c.json({ error: 'Invalid user identifier in token.' }, 400);
  }

  const db = await getDb(c);
  const user = await db.collection('users').findOne(
    { _id: new ObjectId(authUser.id) },
    { projection: { passwordHash: 0 } }
  );

  if (!user) {
    return c.json({ error: 'User account not found.' }, 404);
  }

  return c.json({ user: formatUser(user) });
});

users.put('/me', async (c) => {
  const authUser = c.get('user');
  if (!isValidObjectId(authUser.id)) {
    return c.json({ error: 'Invalid user identifier in token.' }, 400);
  }

  const body = await parseJsonBody(c);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const db = await getDb(c);
  const usersCol = db.collection('users');
  const userId = new ObjectId(authUser.id);

  const current = await usersCol.findOne({ _id: userId });
  if (!current) {
    return c.json({ error: 'User account not found.' }, 404);
  }

  const updates = {};

  if (body.name !== undefined) {
    const name = cleanText(body.name);
    if (name.length < 2 || name.length > 80) {
      return c.json({ error: 'Name must be between 2 and 80 characters.' }, 400);
    }
    updates.name = name;
  }

  if (body.email !== undefined) {
    const email = cleanText(body.email).toLowerCase();
    if (!isValidEmail(email)) {
      return c.json({ error: 'Please enter a valid email address.' }, 400);
    }
    if (email !== current.email) {
      const taken = await usersCol.findOne({ email, _id: { $ne: userId } });
      if (taken) {
        return c.json({ error: 'Another account already uses this email.' }, 409);
      }
    }
    updates.email = email;
  }

  if (body.city !== undefined) {
    const city = cleanText(body.city);
    if (city.length > 60) {
      return c.json({ error: 'City must be 60 characters or fewer.' }, 400);
    }
    updates.city = city || 'Karachi';
  }

  if (body.phone !== undefined) {
    const phone = cleanText(body.phone);
    if (phone.length > 40) {
      return c.json({ error: 'Phone must be 40 characters or fewer.' }, 400);
    }
    updates.phone = phone;
  }

  if (body.password !== undefined && body.password !== '') {
    if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) {
      return c.json({ error: 'New password must be between 8 and 128 characters.' }, 400);
    }
    updates.passwordHash = await bcrypt.hash(body.password, BCRYPT_ROUNDS);
  }

  if (Object.keys(updates).length === 0) {
    return c.json({ error: 'No valid fields provided to update.' }, 400);
  }

  updates.updatedAt = new Date().toISOString();

  await usersCol.updateOne({ _id: userId }, { $set: updates });

  if (updates.name && updates.name !== current.name) {
    await db.collection('items').updateMany(
      { ownerId: userId },
      { $set: { ownerName: updates.name } }
    );
  }

  const updated = await usersCol.findOne(
    { _id: userId },
    { projection: { passwordHash: 0 } }
  );

  return c.json({ user: formatUser(updated) });
});

users.delete('/me', async (c) => {
  const authUser = c.get('user');
  if (!isValidObjectId(authUser.id)) {
    return c.json({ error: 'Invalid user identifier in token.' }, 400);
  }

  const db = await getDb(c);
  const userId = new ObjectId(authUser.id);

  await db.collection('items').deleteMany({ ownerId: userId });
  const result = await db.collection('users').deleteOne({ _id: userId });

  if (result.deletedCount === 0) {
    return c.json({ error: 'User account not found.' }, 404);
  }

  return c.json({ message: 'Account and associated reports deleted.' });
});

export default users;
