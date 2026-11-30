import { Hono } from 'hono';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { requireAuth } from '../middleware/auth.js';
import { isValidObjectId, parseJsonBody } from '../utils/validate.js';
import { serializeItem } from './items.js';

const ai = new Hono();

/**
 * Strips private fields before sending item text to the LLM.
 */
function toSafeCandidate(doc) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    title: doc.title,
    category: doc.category,
    color: doc.color || '',
    brand: doc.brand || '',
    area: doc.area,
    location: doc.location,
    date: doc.date,
    description: doc.description,
  };
}

/**
 * Defensively extracts a JSON array from Workers AI text output.
 */
export function parseAiMatches(rawOutput, validIds) {
  let parsed = null;
  if (rawOutput && Array.isArray(rawOutput.response)) {
    parsed = rawOutput.response;
  } else {
    let text = '';
    if (typeof rawOutput === 'string') {
      text = rawOutput;
    } else if (rawOutput && typeof rawOutput.response === 'string') {
      text = rawOutput.response;
    } else if (typeof rawOutput?.choices?.[0]?.message?.content === 'string') {
      text = rawOutput.choices[0].message.content;
    }

    const stripped = text
      .replace(/```json\s*/gi, '')
      .replace(/```\s*/g, '')
      .trim();

    try {
      parsed = JSON.parse(stripped);
    } catch {
      const arrayMatch = stripped.match(/\[[\s\S]*\]/);
      if (arrayMatch) {
        try {
          parsed = JSON.parse(arrayMatch[0]);
        } catch {
          parsed = null;
        }
      }
    }
  }

  if (!Array.isArray(parsed)) {
    return [];
  }

  const seen = new Set();
  const clean = [];

  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue;
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!validIds.has(id) || seen.has(id)) continue;

    const rawScore = Number(entry.score);
    if (!Number.isFinite(rawScore)) continue;
    const score = Math.max(0, Math.min(100, Math.round(rawScore)));
    if (score < 20) continue;

    const reason =
      typeof entry.reason === 'string' && entry.reason.trim()
        ? entry.reason.trim().slice(0, 200)
        : 'Similar item details and location.';

    seen.add(id);
    clean.push({ id, score, reason });
  }

  clean.sort((a, b) => b.score - a.score);
  return clean.slice(0, 5);
}

ai.post('/match', requireAuth, async (c) => {
  const body = await parseJsonBody(c);
  if (!body || typeof body !== 'object') {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const itemId = typeof body.itemId === 'string' ? body.itemId.trim() : '';
  if (!isValidObjectId(itemId)) {
    return c.json({ error: 'A valid itemId is required.' }, 400);
  }

  const db = await getDb(c);
  const itemsCol = db.collection('items');
  const sourceDoc = await itemsCol.findOne({ _id: new ObjectId(itemId) });

  if (!sourceDoc) {
    return c.json({ error: 'Item report not found.' }, 404);
  }

  const oppositeType = sourceDoc.type === 'lost' ? 'found' : 'lost';

  // Pre-filter in MongoDB to keep the AI prompt small, fast, and relevant.
  const candidates = await itemsCol
    .find({
      _id: { $ne: sourceDoc._id },
      type: oppositeType,
      category: sourceDoc.category,
      status: 'open',
    })
    .sort({ createdAt: -1 })
    .limit(10)
    .toArray();

  if (candidates.length === 0) {
    return c.json({
      matches: [],
      message: `No open ${oppositeType} items in the "${sourceDoc.category}" category yet.`,
    });
  }

  if (!c.env?.AI || typeof c.env.AI.run !== 'function') {
    return c.json({
      matches: [],
      message: 'AI matching service is not bound in this environment.',
    });
  }

  const safeSource = toSafeCandidate(sourceDoc);
  const safeCandidates = candidates.map(toSafeCandidate);
  const candidateById = new Map(candidates.map((doc) => [doc._id.toString(), doc]));
  const validIds = new Set(candidateById.keys());

  const systemPrompt =
    'You match lost and found item reports. Compare the target report with candidate reports of the opposite type. ' +
    'Score each plausible match from 0 to 100 based on title, brand, color, area, location, date proximity, and description. ' +
    'Return ONLY a valid JSON array with no markdown or extra text: ' +
    '[{"id":"<candidate_id>","score":<integer 0-100>,"reason":"<one concise sentence>"}]. ' +
    'If the target report is gibberish or no candidate is a plausible match, return [].';

  const userPrompt = JSON.stringify({
    target: safeSource,
    candidates: safeCandidates,
  });

  try {
    const aiResponse = await c.env.AI.run('@cf/meta/llama-3.3-70b-instruct-fp8-fast', {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.1,
      max_tokens: 512,
    });

    const ranked = parseAiMatches(aiResponse, validIds);
    const viewer = c.get('user');

    const matches = ranked.map((m) => ({
      score: m.score,
      reason: m.reason,
      item: serializeItem(candidateById.get(m.id), viewer),
    }));

    return c.json({
      matches,
      message:
        matches.length > 0
          ? `Found ${matches.length} potential ${oppositeType} match${matches.length === 1 ? '' : 'es'}.`
          : 'No confident matches found among recent reports.',
    });
  } catch (err) {
    console.error('Workers AI matching error:', err);
    return c.json({
      matches: [],
      message: 'No confident matches could be generated right now. Please try again shortly.',
    });
  }
});

export default ai;
