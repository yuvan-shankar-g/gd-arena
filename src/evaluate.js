const { generate, parseJson } = require('./gemini');

const COMPETENCIES = [
  ['communication', 'Communication'],
  ['fluency', 'English Fluency'],
  ['vocabulary', 'Vocabulary'],
  ['content', 'Content Quality'],
  ['confidence', 'Confidence'],
  ['leadership', 'Leadership'],
  ['teamwork', 'Teamwork'],
  ['criticalThinking', 'Critical Thinking'],
];

const FILLERS = /\b(um+|uh+|erm|like,|you know|basically|actually|literally|sort of|kind of)\b/gi;
const CONNECTORS = /\b(however|therefore|because|for example|moreover|in addition|on the other hand|consequently|which means)\b/gi;
const LEADERSHIP = /\b(let's|let us|we should|i suggest|shall we|moving on|the point is|why don't we|we could)\b/gi;
const ACKNOWLEDGE = /\b(agree|good point|i see your point|as (maya|arjun|nova|elena) said|fair enough|that makes sense)\b/gi;
const HEDGES = /\b(maybe|perhaps|i think|i guess|probably|sort of|kind of)\b/gi;

function clamp(n, min = 0, max = 100) {
  return Math.max(min, Math.min(max, Math.round(n)));
}

function analyze(text) {
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  const unique = new Set(words);
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 1);
  const count = (re) => (text.match(re) || []).length;
  return {
    words: words.length,
    uniqueRatio: words.length ? unique.size / words.length : 0,
    sentences: sentences.length,
    fillers: count(FILLERS),
    connectors: count(CONNECTORS),
    leadership: count(LEADERSHIP),
    acknowledge: count(ACKNOWLEDGE),
    hedges: count(HEDGES),
    questions: (text.match(/\?/g) || []).length,
  };
}

function grade(overall) {
  if (overall >= 85) return 'A+';
  if (overall >= 75) return 'A';
  if (overall >= 65) return 'B';
  if (overall >= 50) return 'C';
  return 'Needs Work';
}

function heuristicEvaluation(session) {
  const userTurns = session.turns.filter((t) => t.speaker === 'user');
  const text = userTurns.map((t) => t.text).join(' ');
  const a = analyze(text);
  const turns = Math.max(userTurns.length, 1);
  const avgWords = a.words / turns;

  const scores = {
    communication: clamp(40 + Math.min(avgWords, 40) * 0.9 + a.connectors * 3),
    fluency: clamp(70 - (a.fillers / turns) * 10 + Math.min(a.sentences, 10) * 2),
    vocabulary: clamp(25 + a.uniqueRatio * 85 + Math.min(a.words, 120) * 0.08),
    content: clamp(35 + Math.min(avgWords, 50) * 0.8 + a.connectors * 2),
    confidence: clamp(65 - a.hedges * 4 + a.leadership * 3 + Math.min(turns, 6) * 2),
    leadership: clamp(35 + a.leadership * 8 + a.questions * 3),
    teamwork: clamp(35 + a.acknowledge * 10 + a.questions * 2),
    criticalThinking: clamp(35 + a.connectors * 5 + a.questions * 2 + Math.min(a.sentences, 8) * 2),
  };

  const overall = Math.round(COMPETENCIES.reduce((sum, [key]) => sum + scores[key], 0) / COMPETENCIES.length);

  const strengths = [];
  const improvements = [];
  if (avgWords >= 25) strengths.push('You developed your points instead of one-liners.');
  if (a.connectors >= 2) strengths.push('You structured arguments with linking words.');
  if (a.acknowledge >= 1) strengths.push('You engaged with what other participants said.');
  if (a.questions >= 2) strengths.push('You used questions to drive the discussion.');
  if (a.fillers > turns * 2) improvements.push('Reduce filler words (um, like, basically) - pause instead.');
  if (avgWords < 15) improvements.push('Expand your answers - aim for 2-4 full sentences per turn.');
  if (a.hedges > turns * 2) improvements.push('Sound more decisive: replace "maybe/perhaps" with clear claims.');
  if (a.leadership === 0) improvements.push('Try steering the group: propose a structure or summarize the state of the debate.');
  if (a.connectors < 2) improvements.push('Use connectors (however, therefore, for example) to make your reasoning easy to follow.');
  if (!strengths.length) strengths.push('You showed up and contributed - that is the first step.');
  if (!improvements.length) improvements.push('Push further: bring data, counter-examples, and summarize the group\u2019s progress.');

  return {
    source: 'heuristic',
    scores,
    overall,
    grade: grade(overall),
    summary: `You spoke ${turns} time${turns === 1 ? '' : 's'} with about ${Math.round(avgWords)} words per turn. ${
      overall >= 65 ? 'Solid participation overall.' : 'There is clear room to grow with longer, more structured turns.'
    }`,
    strengths: strengths.slice(0, 4),
    improvements: improvements.slice(0, 4),
    recommendations: [
      'Practice a 3-part answer: point, reason, example.',
      'Name a fellow participant before adding your point - it shows listening.',
      'End one turn with a question to the group to show leadership.',
    ],
  };
}

function transcriptForPrompt(session) {
  return session.turns
    .map((t) => `${t.name}${t.speaker === 'user' ? ' (the candidate being evaluated)' : ''}: ${t.text}`)
    .join('\n');
}

async function aiEvaluation(apiKey, session) {
  const fallback = heuristicEvaluation(session);
  if (!apiKey) return fallback;

  const prompt = `Evaluate the candidate's group discussion performance in the transcript below.
Topic: "${session.topic}"

Transcript:
${transcriptForPrompt(session)}

Return STRICT JSON with this shape:
{
  "summary": "2-3 sentence overall assessment",
  "scores": { "communication": 0-100, "fluency": 0-100, "vocabulary": 0-100, "content": 0-100, "confidence": 0-100, "leadership": 0-100, "teamwork": 0-100, "criticalThinking": 0-100 },
  "strengths": ["3-4 short items"],
  "improvements": ["3-4 short items"],
  "recommendations": ["2-3 actionable practice tips"]
}
Score only the candidate, not the AI participants. Be fair but discriminating; avoid giving every score above 80.`;

  try {
    const text = await generate(apiKey, {
      system: 'You are an expert communication coach who evaluates group discussion performance. Reply with JSON only.',
      prompt,
      json: true,
      temperature: 0.3,
      maxTokens: 900,
    });
    const parsed = parseJson(text);
    if (!parsed || !parsed.scores) return fallback;

    const scores = {};
    for (const [key] of COMPETENCIES) {
      scores[key] = clamp(Number(parsed.scores[key]) || fallback.scores[key]);
    }
    const overall = Math.round(COMPETENCIES.reduce((sum, [key]) => sum + scores[key], 0) / COMPETENCIES.length);

    return {
      source: 'ai',
      scores,
      overall,
      grade: grade(overall),
      summary: parsed.summary || fallback.summary,
      strengths: Array.isArray(parsed.strengths) && parsed.strengths.length ? parsed.strengths.slice(0, 5) : fallback.strengths,
      improvements: Array.isArray(parsed.improvements) && parsed.improvements.length ? parsed.improvements.slice(0, 5) : fallback.improvements,
      recommendations: Array.isArray(parsed.recommendations) && parsed.recommendations.length ? parsed.recommendations.slice(0, 4) : fallback.recommendations,
    };
  } catch (err) {
    console.warn('[evaluate] AI evaluation failed, using heuristic:', err.message);
    return fallback;
  }
}

module.exports = { COMPETENCIES, aiEvaluation, heuristicEvaluation };
