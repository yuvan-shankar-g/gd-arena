const express = require('express');
const store = require('../store');
const { requireAuth, asyncHandler } = require('../auth');
const { getPersona, offlineReply } = require('../personas');
const { generate, resolveKey } = require('../gemini');
const { aiEvaluation } = require('../evaluate');

const router = express.Router();
router.use(requireAuth);

const MAX_TURNS_CONTEXT = 12;

function ownedSession(req, res) {
  const session = store.findSession(req.params.id);
  if (!session || session.userId !== req.user.id) {
    res.status(404).json({ error: 'Session not found' });
    return null;
  }
  return session;
}

function summaryOf(session) {
  return {
    id: session.id,
    topic: session.topic,
    personas: session.personas,
    status: session.status,
    overall: session.evaluation ? session.evaluation.overall : null,
    grade: session.evaluation ? session.evaluation.grade : null,
    createdAt: session.createdAt,
    completedAt: session.completedAt || null,
    turnCount: session.turns.length,
  };
}

router.get('/', (req, res) => {
  const sessions = store.sessionsForUser(req.user.id)
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map(summaryOf);
  res.json({ sessions });
});

router.post('/', (req, res) => {
  const { topic, personaIds, durationMinutes } = req.body || {};
  if (!topic || String(topic).trim().length < 8) {
    return res.status(400).json({ error: 'Please provide a topic (at least 8 characters).' });
  }
  const personas = (Array.isArray(personaIds) ? personaIds : []).map(getPersona).filter(Boolean);
  if (personas.length < 2 || personas.length > 4) {
    return res.status(400).json({ error: 'Pick between 2 and 4 AI participants.' });
  }
  const duration = Math.min(Math.max(Number(durationMinutes) || 10, 3), 30);

  const session = {
    id: store.newId('s_'),
    userId: req.user.id,
    topic: String(topic).trim(),
    personas: personas.map((p) => p.id),
    durationMinutes: duration,
    status: 'active',
    turns: [],
    round: 0,
    createdAt: new Date().toISOString(),
    startedAt: new Date().toISOString(),
    completedAt: null,
    evaluation: null,
  };
  store.db.sessions.push(session);
  store.persist();

  res.status(201).json({
    session: { ...session, personaDetails: personas.map(({ id, name, role, initials, color, description }) => ({ id, name, role, initials, color, description })) },
  });
});

router.get('/:id', (req, res) => {
  const session = ownedSession(req, res);
  if (!session) return;
  res.json({ session });
});

function buildPrompt(session, persona) {
  const recent = session.turns.slice(-MAX_TURNS_CONTEXT)
    .map((t) => `${t.name} (${t.role}): ${t.text}`)
    .join('\n');
  return `Topic of the group discussion: "${session.topic}"

Recent discussion:
${recent || '(the discussion is just starting)'}

It is now your turn to speak as ${persona.name} (${persona.role}). Respond to what was said, stay on topic, and keep your turn to 2-4 sentences. Do not prefix your reply with your name.`;
}

router.post('/:id/turns', asyncHandler(async (req, res) => {
  const session = ownedSession(req, res);
  if (!session) return;
  if (session.status !== 'active') {
    return res.status(400).json({ error: 'This discussion has already ended.' });
  }
  const text = String((req.body || {}).text || '').trim();
  if (!text) return res.status(400).json({ error: 'Your turn cannot be empty.' });
  if (text.length > 4000) return res.status(400).json({ error: 'Keep your turn under 4000 characters.' });

  const userTurn = {
    id: store.newId('t_'),
    speaker: 'user',
    name: req.user.name,
    role: 'You',
    text,
    at: new Date().toISOString(),
  };
  session.turns.push(userTurn);

  const apiKey = resolveKey(req.user);
  const newTurns = [userTurn];

  for (const personaId of session.personas) {
    const persona = getPersona(personaId);
    if (!persona) continue;

    let reply = null;
    if (apiKey) {
      try {
        reply = await generate(apiKey, {
          system: persona.systemPrompt,
          prompt: buildPrompt(session, persona),
          temperature: 0.9,
          maxTokens: 220,
        });
      } catch (err) {
        console.warn(`[sessions] ${persona.name} failed to reply:`, err.message);
      }
    }
    if (!reply) {
      reply = offlineReply(persona, { topic: session.topic, lastUserText: text, round: session.round });
    }

    const turn = {
      id: store.newId('t_'),
      speaker: 'ai',
      personaId: persona.id,
      name: persona.name,
      role: persona.role,
      color: persona.color,
      initials: persona.initials,
      text: reply,
      at: new Date().toISOString(),
    };
    session.turns.push(turn);
    newTurns.push(turn);
  }

  session.round += 1;
  store.persist();
  res.json({ turns: newTurns });
}));

router.post('/:id/finish', asyncHandler(async (req, res) => {
  const session = ownedSession(req, res);
  if (!session) return;
  if (session.status !== 'active') {
    return res.json({ session });
  }
  if (!session.turns.some((t) => t.speaker === 'user')) {
    return res.status(400).json({ error: 'Speak at least once before ending the discussion.' });
  }

  const apiKey = resolveKey(req.user);
  session.evaluation = await aiEvaluation(apiKey, session);
  session.status = 'completed';
  session.completedAt = new Date().toISOString();
  store.persist();

  res.json({ session });
}));

module.exports = router;
