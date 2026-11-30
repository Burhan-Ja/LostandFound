import { MongoClient } from 'mongodb';

const CLIENT_KEY = '_mongoClient';

/**
 * Connects to MongoDB Atlas for the current request.
 * On Cloudflare Workers, TCP sockets cannot be shared across different HTTP requests,
 * so each request gets its own MongoClient that is closed when the response finishes.
 */
export async function getDb(cOrEnv) {
  const isContext = Boolean(cOrEnv && typeof cOrEnv.get === 'function' && cOrEnv.env);
  const env = isContext ? cOrEnv.env : cOrEnv;
  const uri = env?.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not configured in environment secrets.');
  }

  if (isContext) {
    const existing = cOrEnv.get(CLIENT_KEY);
    if (existing) {
      return existing.db('lost_and_found');
    }
  }

  const client = new MongoClient(uri, {
    maxPoolSize: 2,
    serverSelectionTimeoutMS: 10000,
    connectTimeoutMS: 10000,
  });

  await client.connect();

  if (isContext) {
    cOrEnv.set(CLIENT_KEY, client);
  }

  return client.db('lost_and_found');
}

/**
 * Hono middleware that closes any MongoClient opened during the request.
 */
export async function closeDbAfterRequest(c, next) {
  try {
    await next();
  } finally {
    const client = c.get(CLIENT_KEY);
    if (client) {
      const closePromise = client.close().catch(() => {});
      let usedWaitUntil = false;
      try {
        if (c.executionCtx && typeof c.executionCtx.waitUntil === 'function') {
          c.executionCtx.waitUntil(closePromise);
          usedWaitUntil = true;
        }
      } catch {
        usedWaitUntil = false;
      }
      if (!usedWaitUntil) {
        await closePromise;
      }
    }
  }
}
