import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { closeDbAfterRequest, getDb } from './db.js';
import authRoutes from './routes/auth.js';
import itemRoutes from './routes/items.js';
import userRoutes from './routes/users.js';
import aiRoutes from './routes/ai.js';

const app = new Hono();

app.use('*', closeDbAfterRequest);

app.use('*', async (c, next) => {
  const configured = (c.env?.CORS_ORIGIN || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const allowedOrigins = new Set([
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...configured,
  ]);

  const middleware = cors({
    origin: (origin) => {
      if (!origin) return '*';
      if (allowedOrigins.has(origin) || allowedOrigins.has('*')) {
        return origin;
      }
      return null;
    },
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  });

  return middleware(c, next);
});

app.get('/', (c) => {
  return c.json({
    ok: true,
    service: 'Lost & Found Citywide API',
    endpoints: [
      'GET /api/health',
      'POST /api/auth/signup',
      'POST /api/auth/login',
      'GET /api/items',
      'GET /api/items/mine',
      'GET /api/items/:id',
      'POST /api/items',
      'PUT /api/items/:id',
      'DELETE /api/items/:id',
      'GET /api/users/me',
      'PUT /api/users/me',
      'DELETE /api/users/me',
      'POST /api/ai/match',
    ],
  });
});

app.get('/api/health', async (c) => {
  try {
    const db = await getDb(c);
    await db.command({ ping: 1 });
    return c.json({ ok: true, database: 'connected' });
  } catch (err) {
    console.error('Health check failed:', err);
    return c.json({ ok: false, error: 'Database connection failed.' }, 500);
  }
});

app.route('/api/auth', authRoutes);
app.route('/api/items', itemRoutes);
app.route('/api/users', userRoutes);
app.route('/api/ai', aiRoutes);

app.notFound((c) => {
  return c.json({ error: `Route not found: ${c.req.method} ${c.req.path}` }, 404);
});

app.onError((err, c) => {
  console.error('Unhandled API error:', err);
  return c.json({ error: 'Internal server error.' }, 500);
});

export default app;
