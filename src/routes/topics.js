const express = require('express');
const { PRESET_TOPICS, randomTopic } = require('../topics');
const { generate, resolveKey } = require('../gemini');
const { requireAuth, asyncHandler } = require('../auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', (req, res) => {
  res.json({ topics: PRESET_TOPICS });
});

router.post('/generate', asyncHandler(async (req, res) => {
  const { category, exclude } = req.body || {};
  const apiKey = resolveKey(req.user);
  const fallback = randomTopic(Array.isArray(exclude) ? exclude : []);

  if (!apiKey) {
    return res.json({ topic: fallback.title, category: fallback.category, source: 'offline' });
  }

  try {
    const text = await generate(apiKey, {
      system: 'You invent engaging group discussion topics. Reply with one topic only.',
      prompt: `Invent one fresh, debatable group discussion topic${category ? ` in the "${category}" domain` : ''}. ${
        Array.isArray(exclude) && exclude.length ? `Avoid these: ${exclude.join(' | ')}.` : ''
      } Reply with the topic as a single short question sentence, nothing else.`,
      temperature: 1,
      maxTokens: 60,
    });
    const topic = (text || '').replace(/^["'\s]+|["'\s]+$/g, '');
    if (!topic) return res.json({ topic: fallback.title, category: fallback.category, source: 'offline' });
    res.json({ topic, category: category || 'AI generated', source: 'ai' });
  } catch (err) {
    console.warn('[topics] generation failed, using preset:', err.message);
    res.json({ topic: fallback.title, category: fallback.category, source: 'offline' });
  }
}));

module.exports = router;
