const PRESET_TOPICS = [
  { id: 'ai-regulation', title: 'Should governments regulate artificial intelligence?', category: 'Technology' },
  { id: 'remote-work', title: 'Is remote work better than working from an office?', category: 'Workplace' },
  { id: 'free-college', title: 'Should public college education be free?', category: 'Education' },
  { id: 'social-media', title: 'Does social media do more harm than good?', category: 'Society' },
  { id: 'ev-adoption', title: 'Is the shift to electric vehicles happening fast enough?', category: 'Environment' },
  { id: 'four-day-week', title: 'Should companies adopt a four-day work week?', category: 'Workplace' },
  { id: 'ai-jobs', title: 'Will AI create more jobs than it replaces?', category: 'Technology' },
  { id: 'uniform-civil-code', title: 'Is a uniform civil code desirable for a diverse country?', category: 'Policy' },
  { id: 'space-funding', title: 'Should public money fund space exploration?', category: 'Science' },
  { id: 'crypto-regulation', title: 'Should cryptocurrency be tightly regulated?', category: 'Finance' },
];

function randomTopic(exclude = []) {
  const pool = PRESET_TOPICS.filter((t) => !exclude.includes(t.title));
  const list = pool.length ? pool : PRESET_TOPICS;
  return list[Math.floor(Math.random() * list.length)];
}

module.exports = { PRESET_TOPICS, randomTopic };
