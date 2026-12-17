if (requireAuthOrRedirect()) {
  mountUserChip();
  wireLogout();

  const params = new URLSearchParams(location.search);
  const sessionId = params.get('id');
  if (!sessionId) location.href = '/dashboard.html';

  const transcriptEl = document.getElementById('transcript');
  const inputEl = document.getElementById('composer-input');
  const sendBtn = document.getElementById('send-btn');
  const micBtn = document.getElementById('mic-btn');
  const timerEl = document.getElementById('timer');
  const turnStatus = document.getElementById('turn-status');
  const speechStatus = document.getElementById('speech-status');
  const voiceToggle = document.getElementById('voice-toggle');

  let session = null;
  let sending = false;
  let voiceEnabled = false;
  let timerHandle = null;
  let recognition = null;
  let recording = false;
  let baseText = '';

  function personaAvatar(turn) {
    return `<span class="avatar" style="background:${turn.color || '#7c5cff'}">${escapeHtml(turn.initials || initialsOf(turn.name))}</span>`;
  }

  function renderTurn(turn) {
    const div = document.createElement('div');
    if (turn.speaker === 'user') {
      div.className = 'msg user';
      div.innerHTML = `
        <span class="avatar">${escapeHtml(initialsOf(turn.name))}</span>
        <div>
          <div class="who">You</div>
          <div class="bubble">${escapeHtml(turn.text)}</div>
        </div>`;
    } else if (turn.speaker === 'ai') {
      div.className = 'msg';
      div.innerHTML = `
        ${personaAvatar(turn)}
        <div>
          <div class="who">${escapeHtml(turn.name)} <span class="role-tag">${escapeHtml(turn.role)}</span></div>
          <div class="bubble">${escapeHtml(turn.text)}</div>
        </div>`;
    } else {
      div.className = 'msg system';
      div.innerHTML = `<div class="bubble">${escapeHtml(turn.text)}</div>`;
    }
    transcriptEl.appendChild(div);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    return div;
  }

  function renderParticipants() {
    const wrap = document.getElementById('participants');
    const details = session.personaDetails || [];
    const you = `
      <div class="participant">
        <span class="avatar">${escapeHtml(initialsOf(API.user.name))}</span>
        <span><span class="name">You</span><span class="role" style="display:block">Participant</span></span>
      </div>`;
    wrap.innerHTML = you + details.map((p) => `
      <div class="participant" data-persona="${p.id}">
        <span class="avatar" style="background:${p.color}">${p.initials}</span>
        <span><span class="name">${escapeHtml(p.name)}</span><span class="role" style="display:block">${escapeHtml(p.role)}</span></span>
      </div>`).join('');
  }

  function setSpeaking(personaId, speaking) {
    const el = document.querySelector(`[data-persona="${personaId}"]`);
    if (!el) return;
    el.classList.toggle('speaking', speaking);
    const existing = el.querySelector('.pulse');
    if (speaking && !existing) {
      const dot = document.createElement('span');
      dot.className = 'pulse';
      el.appendChild(dot);
    } else if (!speaking && existing) {
      existing.remove();
    }
  }

  function showTyping(persona) {
    const div = document.createElement('div');
    div.className = 'msg typing';
    div.dataset.typing = persona.id;
    div.innerHTML = `
      ${personaAvatar(persona)}
      <div>
        <div class="who">${escapeHtml(persona.name)}</div>
        <div class="bubble">thinking <span class="dots"><span></span><span></span><span></span></span></div>
      </div>`;
    transcriptEl.appendChild(div);
    transcriptEl.scrollTop = transcriptEl.scrollHeight;
    setSpeaking(persona.id, true);
  }

  function removeTyping(personaId) {
    const el = transcriptEl.querySelector(`[data-typing="${personaId}"]`);
    if (el) el.remove();
    setSpeaking(personaId, false);
  }

  function startTimer() {
    if (timerHandle) clearInterval(timerHandle);
    const end = new Date(session.startedAt).getTime() + session.durationMinutes * 60000;
    const tick = () => {
      const left = end - Date.now();
      if (left <= 0) {
        clearInterval(timerHandle);
        timerEl.textContent = '00:00';
        timerEl.classList.add('warn');
        if (!sending && session.status === 'active') finishDiscussion(true);
        return;
      }
      const m = String(Math.floor(left / 60000)).padStart(2, '0');
      const s = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
      timerEl.textContent = `${m}:${s}`;
      timerEl.classList.toggle('warn', left < 60000);
    };
    tick();
    timerHandle = setInterval(tick, 1000);
  }

  async function loadSession() {
    try {
      const data = await API.get(`/sessions/${sessionId}`);
      session = data.session;
      document.getElementById('topic-text').textContent = session.topic;
      document.getElementById('head-topic').textContent = session.topic;
      document.getElementById('head-sub').textContent =
        `${session.durationMinutes} min · ${session.personas.length} AI participants`;

      const details = session.personas.map((id) => {
        const turn = session.turns.find((t) => t.personaId === id);
        const meta = {
          supporter: ['Maya', 'Constructive Supporter', '#34d399', 'MA'],
          challenger: ['Arjun', 'Critical Challenger', '#f87171', 'AR'],
          analyst: ['Nova', 'Analytical Thinker', '#60a5fa', 'NO'],
          mediator: ['Elena', 'Mediator', '#fbbf24', 'EL'],
        }[id];
        return turn
          ? { id, name: turn.name, role: turn.role, color: turn.color, initials: turn.initials }
          : { id, name: meta[0], role: meta[1], color: meta[2], initials: meta[3] };
      });
      session.personaDetails = details;

      renderParticipants();
      transcriptEl.innerHTML = '';
      if (!session.turns.length) {
        renderTurn({ speaker: 'system', text: 'The discussion has started. Open with your first point or question - the AI participants will respond in turn.' });
      }
      session.turns.forEach(renderTurn);

      if (session.status === 'active') {
        startTimer();
      } else {
        timerEl.textContent = 'ended';
        inputEl.disabled = true;
        sendBtn.disabled = true;
        micBtn.disabled = true;
        turnStatus.textContent = 'This discussion has ended.';
        location.href = `/results.html?id=${sessionId}`;
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function sendTurn() {
    const text = inputEl.value.trim();
    if (!text || sending || !session || session.status !== 'active') return;

    sending = true;
    sendBtn.disabled = true;
    turnStatus.textContent = 'Waiting for AI participants…';
    inputEl.value = '';
    autoGrow();

    renderTurn({ speaker: 'user', name: API.user.name, text });

    const personas = session.personaDetails;
    let typingIndex = 0;
    let typingTimer = setInterval(() => {
      if (typingIndex < personas.length) {
        showTyping(personas[typingIndex]);
      }
    }, 900);

    try {
      const data = await API.post(`/sessions/${sessionId}/turns`, { text });
      clearInterval(typingTimer);
      personas.forEach((p) => removeTyping(p.id));
      const aiTurns = data.turns.filter((t) => t.speaker === 'ai');
      data.turns.forEach((turn, i) => {
        if (turn.speaker === 'user') return;
        setTimeout(() => {
          renderTurn(turn);
          Speech.speak(turn.text, voiceEnabled);
        }, i * 260);
      });
      aiTurns.forEach((t) => {
        if (!session.turns.find((x) => x.id === t.id)) session.turns.push(t);
      });
    } catch (err) {
      clearInterval(typingTimer);
      personas.forEach((p) => removeTyping(p.id));
      toast(err.message, 'error');
      inputEl.value = text;
    } finally {
      sending = false;
      sendBtn.disabled = false;
      turnStatus.textContent = '';
      inputEl.focus();
    }
  }

  async function finishDiscussion(auto = false) {
    if (sending) return;
    if (auto) {
      toast('Time is up - generating your evaluation…');
    } else if (!confirm('End the discussion and generate your evaluation?')) {
      return;
    }
    try {
      sendBtn.disabled = true;
      turnStatus.textContent = 'Evaluating your performance…';
      await API.post(`/sessions/${sessionId}/finish`, {});
      location.href = `/results.html?id=${sessionId}`;
    } catch (err) {
      toast(err.message, 'error');
      sendBtn.disabled = false;
      turnStatus.textContent = '';
    }
  }

  function autoGrow() {
    inputEl.style.height = 'auto';
    inputEl.style.height = `${Math.min(inputEl.scrollHeight, 140)}px`;
  }

  sendBtn.addEventListener('click', sendTurn);
  inputEl.addEventListener('input', autoGrow);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendTurn();
    }
  });
  document.getElementById('end-btn').addEventListener('click', () => finishDiscussion(false));

  voiceToggle.addEventListener('click', () => {
    voiceEnabled = !voiceEnabled;
    voiceToggle.textContent = voiceEnabled ? '🔊 Voice on' : '🔇 Voice off';
    if (!voiceEnabled) Speech.stopSpeaking();
  });

  if (Speech.recognitionSupported) {
    recognition = Speech.createRecognition({
      onResult: ({ finalText, interim }) => {
        inputEl.value = `${baseText}${finalText}${interim}`.trimStart();
        if (finalText) baseText = `${baseText}${finalText} `;
        autoGrow();
      },
      onEnd: () => {
        recording = false;
        micBtn.classList.remove('recording');
        speechStatus.textContent = '';
      },
      onError: (e) => {
        speechStatus.textContent = e.error === 'not-allowed' ? 'Microphone permission denied.' : `Voice error: ${e.error}`;
        recording = false;
        micBtn.classList.remove('recording');
      },
    });

    micBtn.addEventListener('click', () => {
      if (!recognition) return;
      if (recording) {
        recognition.stop();
      } else {
        baseText = inputEl.value ? `${inputEl.value} ` : '';
        try {
          recognition.start();
          recording = true;
          micBtn.classList.add('recording');
          speechStatus.textContent = 'Listening… speak now.';
        } catch {
          /* already started */
        }
      }
    });
  } else {
    micBtn.disabled = true;
    micBtn.title = 'Voice input is not supported in this browser';
    speechStatus.textContent = 'Voice input not supported in this browser - typing works fine.';
  }

  loadSession();
}
