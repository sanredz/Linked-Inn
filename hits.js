(() => {
  const API = location.hostname === 'localhost' || location.hostname === '127.0.0.1' ? 'http://localhost:8789' : 'https://azeroth-draft.sanredz.workers.dev';
  let off = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]dev(&|=|$)/.test(location.search), seen = [], last = '';
  try { off = off || localStorage.getItem('li-me') === '1'; seen = JSON.parse(sessionStorage.getItem('liHits') || '[]'); } catch {}
  window.liHit = (page) => {
    if (off || page === last || !/^[a-z-]{2,30}$/.test(page)) return;
    last = page;
    const fresh = !seen.includes(page);
    if (fresh) { seen.push(page); try { sessionStorage.setItem('liHits', JSON.stringify(seen)); } catch {} }
    const body = JSON.stringify({ page, fresh: fresh ? 1 : 0 });
    try {
      if (!navigator.sendBeacon || !navigator.sendBeacon(`${API}/hit`, new Blob([body], { type: 'text/plain' }))) fetch(`${API}/hit`, { method: 'POST', mode: 'no-cors', keepalive: true, body }).catch(() => {});
    } catch {}
  };
})();
