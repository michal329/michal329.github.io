/* Time per project and the note box. Optional by design: nothing on the site depends on this file,
   it makes no request while the page loads, and every failure is silent (the note box offers email instead).
   No cookies, nothing stored on the device. The receiver is tools/visits.gs. */
(() => {
  // Web app URL from Apps Script (ends in /exec). While empty, no times are sent and notes go by email.
  const TO = '';
  const HOST = 'michal329.github.io';

  /* ---------- time per section ---------- */
  function time() {
    let mine = false;
    try { mine = !!localStorage.getItem('nocount'); } catch {}
    if (!TO || location.hostname !== HOST || mine || location.hash === '#me' || navigator.globalPrivacyControl) return;

    const demo = (location.pathname.match(/\/demos\/(\w+)/) || [])[1];
    const NAMES = { top: 'Top', cluster: 'Nebius', agent: 'Research Agent', trip: 'Trip Agent', chess: 'Chess', shop: 'Shop API', projects: 'Workshop', tests: 'Tests', skills: 'Skills', contact: 'Contact' };
    const id = Math.random().toString(36).slice(2, 12); // lives only in this page's memory, joins updates of one visit
    const spent = {}, opened = new Set();
    let at = '', total = 0, sent = 0, active = performance.now();

    if (!demo && 'IntersectionObserver' in window) {
      // Whichever section crosses the middle of the screen is the one being looked at.
      const io = new IntersectionObserver(es => es.forEach(e => {
        const n = NAMES[e.target.id];
        if (e.isIntersecting) at = n; else if (at === n) at = '';
      }), { rootMargin: '-50% 0px -50% 0px' });
      Object.keys(NAMES).forEach(k => { const el = document.getElementById(k); if (el) io.observe(el); });
    }
    ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'].forEach(t => addEventListener(t, () => { active = performance.now(); }, { passive: true, capture: true }));
    addEventListener('click', e => {
      const a = e.target.closest?.('a[target="_blank"]');
      if (a && opened.size < 20) opened.add(a.href.replace(location.origin + '/', '').replace(/^https?:\/\/(www\.)?/, '').slice(0, 80));
    }, true);

    // Count only while the tab is visible and there was some activity in the last minute.
    setInterval(() => {
      if (document.hidden || performance.now() - active > 60000) return;
      total++; if (at) spent[at] = (spent[at] || 0) + 1;
    }, 1000);

    const send = () => {
      if (total < 3 || total === sent) return;
      sent = total;
      let from = '';
      try { from = new URL(document.referrer).hostname; } catch {}
      const body = JSON.stringify({ k: 'visit', id, page: demo ? 'demo: ' + demo : 'portfolio', total, spent, opened: [...opened], from: from === HOST ? '' : from, phone: matchMedia('(pointer: coarse)').matches });
      try { fetch(TO, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'no-referrer', keepalive: true, body }).catch(() => {}); } catch {}
    };
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });
    addEventListener('pagehide', send);
  }

  /* ---------- note box ---------- */
  function note() {
    const form = document.getElementById('note');
    if (!form) return;
    const text = form.elements.text, name = form.elements.name, btn = form.querySelector('button'), out = document.getElementById('note-out');
    const byMail = why => {
      const a = document.createElement('a');
      a.href = `mailto:sprung5866769@gmail.com?subject=${encodeURIComponent('A note about your portfolio')}&body=${encodeURIComponent(text.value + (name.value ? '\n\n' + name.value : ''))}`;
      a.textContent = 'send it by email';
      out.replaceChildren(why + ' Your text is still here, and you can ', a, '.');
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (btn.disabled) return;
      if (!text.value.trim()) { text.focus(); return; }
      if (!TO) return byMail('Direct sending is not available right now.');
      btn.disabled = true; out.textContent = 'Sending…';
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
      try {
        const r = await fetch(TO, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal, body: JSON.stringify({ k: 'note', text: text.value, name: name.value }) });
        if (!(await r.json()).ok) throw 0;
        form.reset(); out.textContent = 'Thank you, your note reached me.';
      } catch { byMail('I couldn’t confirm that your note arrived.'); }
      clearTimeout(t); btn.disabled = false;
    });
  }

  try { note(); } catch {}
  try { time(); } catch {}
})();
