if (requireAuthOrRedirect()) {
  mountUserChip();
  wireLogout();

  const listEl = document.getElementById('history-list');
  let sessions = [];

  function render(filter = '') {
    const q = filter.toLowerCase().trim();
    const items = sessions.filter((s) => !q || s.topic.toLowerCase().includes(q));

    listEl.innerHTML = items.length
      ? items.map((s) => `
          <a class="history-item" href="${s.status === 'completed' ? `/results.html?id=${s.id}` : `/room.html?id=${s.id}`}">
            <span class="score-pill ${scoreClass(s.overall)}">${s.overall !== null ? s.overall : '…'}</span>
            <span style="min-width:0">
              <div class="topic" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(s.topic)}</div>
              <div class="meta">${s.turnCount} turns · ${s.status === 'completed' ? `grade ${s.grade}` : 'in progress'}</div>
            </span>
            <span class="date">${formatDate(s.createdAt)}</span>
          </a>`).join('')
      : '<div class="empty">Nothing here yet. Start a discussion from the dashboard.</div>';
  }

  document.getElementById('search').addEventListener('input', (e) => render(e.target.value));

  API.get('/sessions')
    .then((data) => {
      sessions = data.sessions;
      render();
    })
    .catch((err) => {
      listEl.innerHTML = `<div class="empty">${escapeHtml(err.message)}</div>`;
    });
}
