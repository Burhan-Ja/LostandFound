import { verify } from 'hono/jwt';

function extractBearerToken(c) {
  const header = c.req.header('Authorization') || '';
  if (!header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token || null;
}

/**
 * Protects private routes by verifying the JWT from the Authorization header.
 */
export async function requireAuth(c, next) {
  const secret = c.env?.JWT_SECRET;
  if (!secret) {
    return c.json({ error: 'JWT_SECRET is not configured on the server.' }, 500);
  }

  const token = extractBearerToken(c);
  if (!token) {
    return c.json({ error: 'Authentication required. Please log in.' }, 401);
  }

  try {
    const payload = await verify(token, secret, 'HS256');
    c.set('user', {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
    });
    await next();
  } catch {
    return c.json({ error: 'Invalid or expired token. Please log in again.' }, 401);
  }
}

/**
 * Attaches c.get('user') when a valid JWT is present, or leaves it null for guests.
 */
export async function optionalAuth(c, next) {
  const secret = c.env?.JWT_SECRET;
  const token = extractBearerToken(c);

  if (secret && token) {
    try {
      const payload = await verify(token, secret, 'HS256');
      c.set('user', {
        id: payload.sub,
        email: payload.email,
        name: payload.name,
      });
    } catch {
      c.set('user', null);
    }
  } else {
    c.set('user', null);
  }

  await next();
}
