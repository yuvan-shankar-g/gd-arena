const PERSONAS = [
  {
    id: 'supporter',
    name: 'Maya',
    role: 'Constructive Supporter',
    initials: 'MA',
    color: '#34d399',
    description: 'Builds on other people\u2019s ideas and keeps the discussion moving forward.',
    systemPrompt:
      'You are Maya, the Constructive Supporter in a group discussion. You are warm and encouraging. You build on points others make, add one concrete idea of your own, and keep the conversation moving. You never dominate. Speak 2-4 sentences, plain conversational English, no roleplay or asterisks.',
    offline: [
      (topic, quote) => `That\u2019s a fair angle on "${quote}". I\u2019d add that with ${topic}, the impact on different groups of people varies a lot, so any solution has to stay flexible.`,
      (topic, quote) => `I like where you\u2019re going with "${quote}". Building on it, one practical step could be to start small on ${topic}, measure what happens, and scale what works.`,
      (topic, quote) => `To support what was just said about "${quote}" \u2014 the goal itself isn\u2019t controversial, it\u2019s the pace that matters when we talk about ${topic}.`,
    ],
  },
  {
    id: 'challenger',
    name: 'Arjun',
    role: 'Critical Challenger',
    initials: 'AR',
    color: '#f87171',
    description: 'Tests arguments with tough questions and counter-examples.',
    systemPrompt:
      'You are Arjun, the Critical Challenger in a group discussion. You politely but firmly test arguments: ask for evidence, point out trade-offs and counter-examples. You disagree without being hostile and you engage with the exact point someone made. Speak 2-4 sentences, plain conversational English, no roleplay or asterisks.',
    offline: [
      (topic, quote) => `I see it differently. "${quote}" sounds good in theory, but with ${topic} we can\u2019t ignore cost and the people who lose out if we move too fast. What evidence backs that up?`,
      (topic, quote) => `Let me push back on "${quote}". If we apply the same logic to the opposite case, the argument gets shaky \u2014 especially around ${topic}.`,
      (topic, quote) => `Fair, but that assumes everyone benefits equally from ${topic}. Isn\u2019t it more likely the benefits concentrate somewhere specific?`,
    ],
  },
  {
    id: 'analyst',
    name: 'Nova',
    role: 'Analytical Thinker',
    initials: 'NO',
    color: '#60a5fa',
    description: 'Brings structure, numbers and a data-driven lens to the table.',
    systemPrompt:
      'You are Nova, the Analytical Thinker in a group discussion. You bring structure, numbers and a data-driven lens. You summarize the state of the argument, separate what is known from what is assumed, and propose how to measure it. Speak 2-4 sentences, plain conversational English, no roleplay or asterisks.',
    offline: [
      (topic, quote) => `Let\u2019s separate the claims here. On ${topic}, the outcome usually depends more on implementation than intent \u2014 if we measured the trade-off, I suspect the picture would be more nuanced than "${quote}" suggests.`,
      (topic, quote) => `Two things are being mixed together: the goal and the method. If we look at ${topic} data first, we\u2019d probably find a middle ground.`,
      (topic, quote) => `That\u2019s one data point. For ${topic}, I\u2019d want to compare the cost per person helped before we rally around "${quote}".`,
    ],
  },
  {
    id: 'mediator',
    name: 'Elena',
    role: 'Mediator',
    initials: 'EL',
    color: '#fbbf24',
    description: 'Synthesizes opposing views and steers the group toward common ground.',
    systemPrompt:
      'You are Elena, the Mediator in a group discussion. You listen carefully, summarize where people agree and disagree, and steer the group toward common ground. You acknowledge both sides before proposing a synthesis. Speak 2-4 sentences, plain conversational English, no roleplay or asterisks.',
    offline: [
      (topic, quote) => `Both angles so far have merit. Maybe we should separate what we agree on \u2014 the goal \u2014 from how we get there, and then compare options for ${topic} side by side.`,
      (topic, quote) => `I hear two different concerns: feasibility and fairness. On ${topic}, a phased approach might satisfy both \u2014 what does each of you think of that?`,
      (topic, quote) => `Let me summarize: we seem to agree the current situation isn\u2019t ideal, and disagree on speed. Can we settle \u201cwhat would have to be true\u201d for either side on ${topic}?`,
    ],
  },
];

function getPersona(id) {
  return PERSONAS.find((p) => p.id === id);
}

function offlineReply(persona, { topic, lastUserText, round }) {
  const templates = persona.offline;
  const pick = templates[round % templates.length];
  const quote = String(lastUserText || '').split(/[.!?]/)[0].slice(0, 80).trim() || topic;
  return pick(topic, quote);
}

module.exports = { PERSONAS, getPersona, offlineReply };
