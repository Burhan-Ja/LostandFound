import { Hono } from 'hono';
import { sign } from 'hono/jwt';
import bcrypt from 'bcryptjs';
import { getDb } from '../db.js';
import { cleanText, isValidEmail, parseJsonBody } from '../utils/validate.js';

const auth = new Hono();
const BCRYPT_ROUNDS = 8;
const TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60;

function formatUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    city: user.city || 'Karachi',
    phone: user.phone || '',
    createdAt: user.createdAt,
  };
}

async function issueToken(user, secret) {
  const now = Math.floor(Date.now() / 1000);
  return sign(
    {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    },
    secret,
    'HS256'
  );
}

auth.post('/signup', async (c) => {
  const secret = c.env?.JWT_SECRET;
  if (!secret) {
    return c.json({ error: 'JWT_SECRET is not configured on the server.' }, 500);
  }

  const body = await parseJsonBody(c);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const name = cleanText(body.name);
  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const city = cleanText(body.city) || 'Karachi';
  const phone = cleanText(body.phone);

  if (name.length < 2 || name.length > 80) {
    return c.json({ error: 'Name must be between 2 and 80 characters.' }, 400);
  }
  if (!isValidEmail(email)) {
    return c.json({ error: 'Please enter a valid email address.' }, 400);
  }
  if (password.length < 8 || password.length > 128) {
    return c.json({ error: 'Password must be between 8 and 128 characters.' }, 400);
  }

  const db = await getDb(c);
  const users = db.collection('users');

  const existing = await users.findOne({ email });
  if (existing) {
    return c.json({ error: 'An account with this email already exists.' }, 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const now = new Date().toISOString();
  const newUser = {
    name,
    email,
    passwordHash,
    city,
    phone,
    createdAt: now,
    updatedAt: now,
  };

  const result = await users.insertOne(newUser);
  const created = { ...newUser, _id: result.insertedId };
  const token = await issueToken(created, secret);

  return c.json({ token, user: formatUser(created) }, 201);
});

auth.post('/login', async (c) => {
  const secret = c.env?.JWT_SECRET;
  if (!secret) {
    return c.json({ error: 'JWT_SECRET is not configured on the server.' }, 500);
  }

  const body = await parseJsonBody(c);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  if (!isValidEmail(email) || !password) {
    return c.json({ error: 'Email and password are required.' }, 400);
  }

  const db = await getDb(c);
  const user = await db.collection('users').findOne({ email });
  if (!user) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    return c.json({ error: 'Invalid email or password.' }, 401);
  }

  const token = await issueToken(user, secret);
  return c.json({ token, user: formatUser(user) }, 200);
});

export default auth;
