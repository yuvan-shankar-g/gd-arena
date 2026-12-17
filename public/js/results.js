if (requireAuthOrRedirect()) {
  mountUserChip();
  wireLogout();

  const sessionId = new URLSearchParams(location.search).get('id');
  const content = document.getElementById('content');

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

  function ring(score) {
    const r = 62;
    const c = 2 * Math.PI * r;
    const filled = (score / 100) * c;
    return `
      <div class="ring-wrap">
        <svg width="150" height="150" viewBox="0 0 150 150">
          <circle cx="75" cy="75" r="${r}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="12" />
          <circle cx="75" cy="75" r="${r}" fill="none" stroke="url(#ringGrad)" stroke-width="12"
            stroke-linecap="round" stroke-dasharray="${filled} ${c}" transform="rotate(-90 75 75)" />
          <defs>
            <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#7c5cff" />
              <stop offset="100%" stop-color="#22d3ee" />
            </linearGradient>
          </defs>
        </svg>
        <div class="ring-value">
          <div>
            <div class="num">${score}</div>
            <div class="cap">out of 100</div>
          </div>
        </div>
      </div>`;
  }

  function radar(scores) {
    const size = 340;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 130;
    const labels = COMPETENCIES.map(([, label]) => label);
    const values = COMPETENCIES.map(([key]) => scores[key] || 0);
    const n = labels.length;
    const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;
    const point = (i, r) => [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r];

    let grid = '';
    for (const level of [0.25, 0.5, 0.75, 1]) {
      const pts = labels.map((_, i) => point(i, radius * level).join(',')).join(' ');
      grid += `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1" />`;
    }
    labels.forEach((_, i) => {
      const [x, y] = point(i, radius);
      grid += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.06)" />`;
    });

    const dataPts = values.map((v, i) => point(i, (Math.max(v, 3) / 100) * radius).join(',')).join(' ');
    const labelEls = labels.map((label, i) => {
      const [x, y] = point(i, radius + 22);
      const anchor = Math.abs(x - cx) < 10 ? 'middle' : x > cx ? 'start' : 'end';
      return `<text x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="middle" fill="#98a1bf" font-size="10.5">${label}</text>`;
    }).join('');

    const dots = values.map((v, i) => {
      const [x, y] = point(i, (Math.max(v, 3) / 100) * radius);
      return `<circle cx="${x}" cy="${y}" r="3.5" fill="#22d3ee" />`;
    }).join('');

    return `
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
        ${grid}
        <polygon points="${dataPts}" fill="rgba(124,92,255,0.25)" stroke="#7c5cff" stroke-width="2" />
        ${dots}
        ${labelEls}
      </svg>`;
  }

  function gradeClass(g) {
    if (g === 'A+' || g === 'A') return 'badge badge-green';
    if (g === 'B') return 'badge';
    if (g === 'C') return 'badge badge-amber';
    return 'badge badge-red';
  }

  async function load() {
    if (!sessionId) { location.href = '/dashboard.html'; return; }
    try {
      const { session } = await API.get(`/sessions/${sessionId}`);
      if (!session.evaluation) {
        content.innerHTML = `<div class="empty mt-4">This session has no evaluation yet. <a href="/room.html?id=${sessionId}">Resume the discussion →</a></div>`;
        return;
      }
      const ev = session.evaluation;

      const comps = COMPETENCIES.map(([key, label]) => `
        <div class="comp">
          <span class="cname">${label}</span>
          <span class="cscore">${ev.scores[key]}</span>
          <div class="bar"><span style="width:${ev.scores[key]}%"></span></div>
        </div>`).join('');

      const transcript = session.turns.map((t) => `
        <div class="t-item">
          <span class="t-name" style="color:${t.speaker === 'user' ? '#22d3ee' : (t.color || '#98a1bf')}">${escapeHtml(t.name)}</span>
          <span>${escapeHtml(t.text)}</span>
        </div>`).join('');

      const list = (items, cls) => `<ul class="feedback-list">${items.map((i) => `<li class="${cls}">${escapeHtml(i)}</li>`).join('')}</ul>`;

      content.innerHTML = `
        <section class="result-head">
          ${ring(ev.overall)}
          <div style="flex:1;min-width:240px">
            <div class="row" style="margin-bottom:10px">
              <span class="${gradeClass(ev.grade)}" style="font-size:0.95rem;padding:6px 14px;">Grade ${ev.grade}</span>
              <span class="badge">${ev.source === 'ai' ? 'Gemini evaluation' : 'Offline evaluation'}</span>
            </div>
            <h1 style="font-size:1.5rem;margin-bottom:8px">${escapeHtml(session.topic)}</h1>
            <p class="muted" style="margin:0">${escapeHtml(ev.summary)}</p>
          </div>
        </section>

        <div class="two-col mt-4">
          <section class="card">
            <div class="card-title">Competency breakdown</div>
            <div class="comp-grid">${comps}</div>
          </section>
          <section class="card">
            <div class="card-title">Skill radar</div>
            <div class="chart-wrap">${radar(ev.scores)}</div>
          </section>
        </div>

        <div class="feedback-grid mt-4">
          <section class="card" style="padding:20px;">
            <div class="card-title" style="color:var(--green)">✓ Key strengths</div>
            ${list(ev.strengths)}
          </section>
          <section class="card" style="padding:20px;">
            <div class="card-title" style="color:var(--amber)">△ Areas to improve</div>
            ${list(ev.improvements)}
          </section>
          <section class="card" style="padding:20px;">
            <div class="card-title" style="color:var(--accent-2)">→ Recommendations</div>
            ${list(ev.recommendations)}
          </section>
        </div>

        <section class="card mt-4">
          <div class="card-title">Full transcript</div>
          <div class="transcript-box">${transcript}</div>
        </section>

        <div class="row mt-4" style="justify-content:center">
          <a class="btn btn-ghost" href="/history.html">View history</a>
          <a class="btn btn-primary" href="/dashboard.html">Practice again →</a>
        </div>
      `;
    } catch (err) {
      content.innerHTML = `<div class="empty mt-4">${escapeHtml(err.message)}</div>`;
    }
  }

  load();
}
