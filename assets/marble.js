/* Scheduling game, Trip Agent and Shop API rigs, marble counter and Pip the pawn. No dependencies. */
(() => {
  const $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SITE = 'https://michal329.github.io/';

  /* ---------- sound: off until asked for ---------- */
  const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  let audio = null, loud = false;
  window.chime = (k, delay = 0) => {
    if (!loud || !audio || k < 0) return;
    const t = audio.currentTime + delay;
    [[1, .16], [2.76, .05]].forEach(([mul, vol]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.frequency.value = SCALE[k % SCALE.length] * mul; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .7);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .75);
    });
  };
  $('sound').onclick = e => {
    e.stopPropagation(); loud = !loud; $('sound').setAttribute('aria-pressed', loud);
    if (loud) { audio ??= new AudioContext(); audio.resume(); window.chime(0); window.chime(2, .1); }
  };

  /* ---------- a burst of bouncing marbles for the good moments ---------- */
  window.marbles = n => {
    for (let k = 0; k < 6; k++) window.chime(k, k * .08);
    if (calm) return;
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), W = cv.width = innerWidth, H = cv.height = innerHeight, t0 = performance.now();
    cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:25'; document.body.append(cv);
    const bs = Array.from({ length: n }, () => ({ x: Math.random() * W, y: -20 - Math.random() * H * .7, vx: (Math.random() - .5) * 5, vy: 0, r: 8 + Math.random() * 12, c: pick(['#ff4f2e', '#e3b465', '#ffdccb', '#7cc4c9']) }));
    let prev = t0;
    (function fall(now) {
      const k = Math.min(3, (now - prev) / 16.7), age = now - t0; prev = now; g.clearRect(0, 0, W, H);
      for (const b of bs) {
        b.vy += .55 * k; b.x += b.vx * k; b.y += b.vy * k;
        if (b.y > H - b.r && age < 2600) { b.y = H - b.r; b.vy *= -.68; }
        if (b.x < b.r || b.x > W - b.r) { b.vx *= -1; b.x = Math.max(b.r, Math.min(W - b.r, b.x)); }
        g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill();
        g.fillStyle = '#ffffffbb'; g.beginPath(); g.arc(b.x - b.r * .33, b.y - b.r * .36, b.r * .24, 0, 7); g.fill();
      }
      age < 4200 ? requestAnimationFrame(fall) : cv.remove();
    })(t0);
  };

  /* ---------- Beat the cluster ---------- */
  const NODES = 3, GPUS = 8, ROUND = 40, REAL = 42.7;
  const COLOR = { 1: 'var(--j1)', 2: 'var(--j2)', 4: 'var(--j4)', 8: 'var(--j8)' };
  const rig = $('rig'), nodesEl = $('nodes'), queueEl = $('queue');
  let grid, queue, picked, playing = false, used, elapsed, last, botAt = 0;

  const pick = a => a[Math.floor(Math.random() * a.length)];
  const newJob = () => ({ g: pick([1, 1, 2, 2, 2, 4, 4, 4, 8]), d: 8 + Math.floor(Math.random() * 9) });
  const free = n => grid[n].filter(c => !c).length;

  nodesEl.innerHTML = Array.from({ length: NODES }, (_, n) =>
    `<button type="button" class="node" data-n="${n}"><span>node-${n + 1}</span><span class="gpus">${'<span class="gpu"></span>'.repeat(GPUS)}</span></button>`).join('');
  const nodeBtns = [...nodesEl.children];

  function reset() {
    grid = Array.from({ length: NODES }, () => Array(GPUS).fill(null));
    queue = Array.from({ length: 4 }, newJob);
    picked = 0; used = 0; elapsed = 0; last = performance.now();
    nodesEl.querySelectorAll('.gpu').forEach(c => c.innerHTML = '');
    drawQueue();
  }
  function drawQueue() {
    queueEl.innerHTML = queue.map((j, i) =>
      `<button type="button" class="job" data-i="${i}" style="--c:${COLOR[j.g]}" aria-pressed="${playing && i === picked}" aria-label="Job: ${j.g} GPUs for ${j.d} hours"><span class="pips">${'<i></i>'.repeat(j.g)}</span><span>${j.g} GPU${j.g > 1 ? 's' : ''}<small>${j.d} h</small></span></button>`).join('');
    drawFit();
  }
  function drawFit() {
    nodeBtns.forEach((b, n) => {
      const f = free(n), fits = f >= queue[picked].g;
      b.classList.toggle('fits', fits);
      b.setAttribute('aria-disabled', !(playing && fits));
      b.setAttribute('aria-label', `node ${n + 1}, ${f} of ${GPUS} GPUs free`);
    });
  }
  function place(n) {
    const job = queue[picked];
    if (free(n) < job.g) return false;
    const end = elapsed + job.d, cells = nodeBtns[n].querySelectorAll('.gpu');
    let left = job.g;
    for (let i = 0; i < GPUS && left; i++) if (!grid[n][i]) {
      grid[n][i] = end; left--;
      cells[i].innerHTML = `<i style="--c:${COLOR[job.g]};animation-duration:${job.d}s"></i>`;
    }
    queue[picked] = newJob(); // refill in place, so the other jobs don't move under the pointer
    drawQueue();
    return true;
  }
  const util = () => elapsed ? used / (elapsed * NODES * GPUS) * 100 : 0;
  function gauge() {
    const u = util(), win = u > REAL;
    $('util').textContent = Math.round(u) + '%';
    $('utilbar').style.width = u + '%';
    $('utilbar').classList.toggle('win', win); $('gauge').classList.toggle('win', win);
  }
  function step(now) {
    let dt = Math.min(.25, (now - last) / 1000); last = now;
    if (playing) dt = Math.min(dt, ROUND - elapsed);
    let freed = false;
    grid.forEach((row, n) => row.forEach((end, i) => {
      if (!end) return;
      used += Math.min(dt, Math.max(0, end - elapsed));
      if (end <= elapsed + dt) { row[i] = null; nodeBtns[n].querySelectorAll('.gpu')[i].innerHTML = ''; freed = true; }
    }));
    elapsed += dt;
    if (freed) drawFit();
    if (playing) {
      $('rigmsg').innerHTML = `<b>${Math.ceil(ROUND - elapsed)} s left.</b> Pick a job, then a node with enough free GPUs.`;
      if (elapsed >= ROUND) finish();
    } else if (now > botAt) { // idle demo: a deliberately lazy scheduler, so the player has something to beat
      botAt = now + 5600; picked = Math.floor(Math.random() * 4);
      const n = nodeBtns.findIndex((_, i) => free(i) >= queue[picked].g);
      if (n >= 0) place(n);
      if (elapsed > 90) { used *= .5; elapsed0(); }
    }
    gauge();
  }
  // Keep the idle demo's average recent instead of letting it flatten out.
  function elapsed0() { const shift = elapsed * .5; elapsed -= shift; grid = grid.map(r => r.map(e => e && e - shift)); }

  let visible = true, loop = false;
  function frame(now) { if (!visible && !playing) { loop = false; return; } step(now); requestAnimationFrame(frame); }
  function wake() { if (loop || (calm && !playing)) return; loop = true; last = performance.now(); requestAnimationFrame(frame); }
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) wake(); }).observe(rig);

  function start() {
    playing = true; rig.classList.add('playing'); $('pip').classList.add('away'); close(); $('share').hidden = true; $('play').textContent = 'Restart';
    reset(); gauge(); wake();
  }
  function finish() {
    playing = false; rig.classList.remove('playing'); $('pip').classList.remove('away');
    const u = Math.round(util()), win = util() > REAL;
    let best = u; try { best = Math.max(u, +localStorage.getItem('rigbest') || 0); localStorage.setItem('rigbest', best); } catch {}
    $('rigmsg').innerHTML = `<b>You kept ${u}% of the GPUs busy${win ? ', more than the real cluster.' : '. The real cluster got 42.7%.'}</b> Your best: ${best}%.`;
    $('play').textContent = 'Play again'; $('share').hidden = false; $('share').dataset.u = u;
    botAt = performance.now() + 6000; drawQueue();
    if (win) window.marbles(40);
    if (innerWidth > 860) say(win ? 'win' : 'lose'); // on phones the bubble would cover the score
    if (calm) loop = false;
  }
  $('play').onclick = start;
  queueEl.onclick = e => { const b = e.target.closest('.job'); if (!b) return; if (!playing) return start(); picked = +b.dataset.i; drawQueue(); queueEl.children[picked].focus(); };
  nodesEl.onclick = e => {
    const b = e.target.closest('.node'); if (!b) return;
    if (!playing) return start();
    if (!place(+b.dataset.n)) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
  };
  $('share').onclick = async () => {
    const text = `I kept ${$('share').dataset.u}% of a GPU cluster busy in Michal Sprung's portfolio. The real one ran at 42.7%. Your turn:`;
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ text, url: SITE });
      else { await navigator.clipboard.writeText(`${text} ${SITE}`); $('share').textContent = 'Copied'; setTimeout(() => $('share').textContent = 'Share score', 1600); }
    } catch {}
  };
  reset();
  // Start with two jobs running so the first frame already reads as a working cluster.
  queue[0] = { g: 4, d: 12 }; queue[1] = { g: 2, d: 9 };
  [0, 1].forEach(n => { picked = n; place(n); });
  botAt = performance.now() + 2500;
  gauge(); wake();

  /* ---------- Visit counter: every visit is a marble in the bowl ----------
     The badge counts one view each time its image loads, but sends no CORS header, so the
     number itself is read (without counting) through shields.io, which does. Only the real
     site counts; open the site once with #me to stop counting this browser. */
  const HOST = 'michal329.github.io', id = $('jobid'), BADGE = `https://visitor-badge.laobi.icu/badge?page_id=${HOST}`;
  let mine = false;
  try { if (location.hash === '#me') localStorage.setItem('nocount', '1'); mine = !!localStorage.getItem('nocount'); } catch {}
  const show = () => { $('count').hidden = false; };
  const readCount = async () => {
    const url = encodeURIComponent(`${BADGE}&query_only=true&t=${Date.now()}`);
    const r = await fetch(`https://img.shields.io/badge/dynamic/xml.json?label=n&query=%2F%2F*%5Blocal-name()%3D'text'%5D%5Blast()%5D&url=${url}`, { referrerPolicy: 'no-referrer' });
    const n = parseInt((await r.json()).value, 10);
    if (!(n > 0)) throw new Error('no count');
    return n;
  };
  if (location.hostname !== HOST) { id.textContent = 'preview'; show(); window.fillBowl(+new URLSearchParams(location.search).get('marbles') || 64); }
  else if (mine) readCount().then(n => { id.textContent = n.toLocaleString('en'); $('count').replaceChildren(id, n > 1 ? ' marbles so far' : ' marble so far'); show(); window.fillBowl(n); }).catch(() => {});
  else {
    const img = new Image(); img.referrerPolicy = 'no-referrer'; img.alt = 'Number of page views';
    img.onload = () => {
      if (img.naturalWidth <= 10) return; // filters answer with a 1px image
      readCount().then(n => { id.textContent = n.toLocaleString('en'); show(); window.fillBowl(n); })
        .catch(() => { id.replaceChildren(img); show(); });
    };
    img.src = `${BADGE}&left_text=%20&left_color=%23072a32&right_color=%23072a32`;
  }

  /* ---------- Trip Agent: the same agent on two harnesses ---------- */
  // Lines per harness part, from the comparison table in the repository's REPORT.md.
  const PARTS = [['Loop', 30, 3], ['Tools', 55, 7], ['History', 51, 2], ['Memory', 22, 3], ['Context', 32, 1], ['Compaction', 36, 0], ['Caching', 10, 0], ['Tokens', 51, 1]];
  $('parts').innerHTML = PARTS.map(([n]) => `<li><i></i><span>${n}<small></small></span></li>`).join('');
  function harness(sdk) {
    [...$('parts').children].forEach((li, k) => {
      const n = PARTS[k][sdk ? 2 : 1];
      li.className = n ? '' : 'auto';
      li.firstChild.style.transform = `scale(${n ? Math.max(.16, Math.sqrt(n / 55)).toFixed(2) : .3})`;
      li.querySelector('small').textContent = n ? `${n} line${n > 1 ? 's' : ''}` : 'automatic';
    });
    $('h-api').setAttribute('aria-pressed', !sdk); $('h-sdk').setAttribute('aria-pressed', sdk);
    $('partsum').textContent = sdk ? 'On the Agent SDK, 17 lines do the work of all eight parts.' : 'By hand on the raw API: 287 lines, so I know what each part does.';
  }
  $('h-api').onclick = () => harness(false); $('h-sdk').onclick = () => harness(true); harness(false);

  let budget = '2,000';
  const memo = (text, asking) => { $('budget').textContent = `Under ${budget} ILS`; $('bub').textContent = text; $('m-ask').hidden = asking; $('m-yes').hidden = $('m-no').hidden = !asking; };
  $('m-ask').textContent = 'Tell it: “Let’s spend 5,000”';
  $('m-ask').onclick = () => { if (budget !== '2,000') { budget = '2,000'; return memo('Memory reset. Try to change the plan.', false); } memo('You told me to stay under 2,000 ILS. Should I change that to 5,000?', true); $('m-yes').focus(); };
  const settle = (b, text) => { budget = b; memo(text, false); $('m-ask').textContent = b === '2,000' ? 'Tell it: “Let’s spend 5,000”' : 'Start over'; $('m-ask').focus(); };
  $('m-yes').onclick = () => settle('5,000', 'Changed to 5,000 ILS, and I logged the change.');
  $('m-no').onclick = () => settle('2,000', 'Keeping 2,000 ILS. Nothing was overwritten.');
  $('m-ask').addEventListener('click', () => { if (budget === '2,000' && $('m-yes').hidden) $('m-ask').textContent = 'Tell it: “Let’s spend 5,000”'; });

  /* ---------- Shop API: cache-aside with a circuit breaker ---------- */
  const AT = { you: [46, 120], api: [180, 120], redis: [352, 58], db: [352, 186] }, BREAK = 8000;
  let cached = false, dead = false, breakUntil = 0, version = 1, moving = false, lines = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const log = (tag, text) => { lines = [...lines, `<div><b>${tag}</b> ${text}</div>`].slice(-4); $('shoplog').innerHTML = lines.join(''); };
  const go = async k => { $('req').style.transform = `translate(${AT[k][0]}px,${AT[k][1]}px)`; await wait(calm ? 60 : 430); };
  go('you');
  $('s-send').onclick = async () => {
    if (moving) return; moving = true; lines = []; $('s-send').disabled = true;
    log('GET', `/api/Products (keys v${version})`); await go('api');
    let hit = false;
    if (Date.now() < breakUntil) log('breaker', 'open, so Redis is skipped');
    else {
      await go('redis');
      if (dead) { breakUntil = Date.now() + BREAK; log('redis', 'failed and logged; breaker opens for 30 s'); }
      else if (cached) { hit = true; log('redis', 'hit, the database rests'); }
      else log('redis', 'miss');
      await go('api');
    }
    if (!hit) {
      await go('db'); await go('api');
      const skip = dead || Date.now() < breakUntil;
      if (!skip) cached = true;
      log('database', skip ? 'served the request anyway' : 'answered, and the result is now cached');
    }
    await go('you'); log('200', 'OK'); moving = false; $('s-send').disabled = false; $('s-send').focus({ preventScroll: true });
  };
  $('s-plug').onclick = () => {
    dead = !dead; cached = false; $('shoprig').classList.toggle('dead', dead);
    $('s-plug').textContent = dead ? 'Plug Redis back in' : 'Unplug Redis';
    lines = []; log('redis', dead ? 'is down. Now send a request.' : 'is back. The breaker lets it in again once its break is over.');
  };
  $('s-edit').onclick = () => { version++; cached = false; lines = []; log('PUT', `a product changed: keys move to v${version}, so every old cached list is unreachable at once`); };
  log('ready', 'send a request, then send it again');

  /* ---------- Pip the pawn ---------- */
  const pip = $('pip'), btn = $('pipbtn'), box = $('pipbox'), txt = $('piptext'), qs = $('pipq');
  const SAY = {
    hello: ['Hi, I’m Pip.', 'I’m a pawn from Kung Fu Chess, so I jump. What would you like to know about Michal?'],
    best: ['Where to look first', '<ul><li><a href="#cluster">Nebius</a> for machine learning on real data.</li><li><a href="#agent">Research Agent</a> and <a href="#trip">Trip Agent</a> for LLM work.</li><li><a href="#chess">Kung Fu Chess</a> and <a href="#shop">Shop API</a> for backend.</li></ul>'],
    roles: ['Roles', 'AI, GenAI and ML engineering, or software and backend work close to AI.'],
    contact: ['Get in touch', '<a href="mailto:sprung5866769@gmail.com">Send an email</a>, open <a href="https://www.linkedin.com/in/michal-sprung-481696412/" target="_blank" rel="noopener">LinkedIn</a> or <a href="Michal_Sprung_CV.pdf" target="_blank">read the CV</a>.'],
    note: ['Yes please!', 'Reviews, remarks, ideas and advice all fit in <a href="#notes">the postbox</a>.'],
    win: ['Nice scheduling!', 'You beat the real cluster. Next, a marble is waiting for you at <a href="#agent">the second stop</a>.'],
    lose: ['Tough queue.', 'Tip: keep one node clear for the 8-GPU jobs.'],
  };
  const ASK = { short: 'Give me the 30-second version', best: 'Which project should I see first?', roles: 'What roles is Michal looking for?', contact: 'How do I get in touch?', note: 'Can I leave a note?' };
  function jump() { btn.classList.remove('jump'); void btn.offsetWidth; btn.classList.add('jump'); }
  function say(k) {
    $('piphead').textContent = SAY[k][0]; txt.innerHTML = SAY[k][1];
    qs.innerHTML = Object.entries(ASK).filter(([q]) => q !== k).map(([q, t]) => `<button type="button" data-q="${q}">${t}</button>`).join('');
    qs.hidden = k === 'win' || k === 'lose';
    box.hidden = false; btn.setAttribute('aria-expanded', 'true'); jump();
  }
  function close() { box.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
  btn.onclick = () => box.hidden ? say('hello') : (close(), jump());
  $('pipx').onclick = () => { close(); btn.focus(); };
  qs.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.q === 'short') { close(); $('brief-open').click(); } else { say(b.dataset.q); $('pipx').focus(); } };
  txt.onclick = e => { if (e.target.closest('a[href^="#"]')) close(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { close(); btn.focus(); } });
  if (!calm) addEventListener('pointermove', e => {
    const r = btn.getBoundingClientRect(), dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height * .3, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 120) * 2.6;
    $('pippupils').setAttribute('transform', `translate(${(dx / d * m).toFixed(2)} ${(dy / d * m).toFixed(2)})`);
  }, { passive: true });

  /* ---------- notes: the visitor's marble grows as they write, then drops into the postbox ----------
     NOTE_URL is a Google Apps Script that mails the note to MAIL and answers JSON with "success".
     If it is empty, the note opens in the visitor's own mail app instead. */
  const NOTE_URL = 'https://script.google.com/macros/s/AKfycbxD3qhcs8KR5PuzOBr0vTpaCR8KDRudzNvA_mEk6Sbovw_Bb_z2MlBUAWP6roniscBRlA/exec', MAIL = 'sprung5866769@gmail.com';
  const KINDS = [
    ['Review', '#ff4f2e', 'What stayed with you after the ride?', '<circle cx="-4" cy="-3" r="1.8"/><circle cx="4" cy="-3" r="1.8"/><path d="M-6 3q6 6 12 0"/>'],
    ['Remark', '#7cc4c9', 'What felt off, broken or confusing?', '<circle cx="-4" cy="-3" r="1.8"/><circle cx="4" cy="-3" r="1.8"/><circle cy="4.500" r="2"/>'],
    ['Bright idea', '#e3b465', 'What would you add to the machine?', '<path d="M-6 -3q2 -3 4 0M2 -3q2 -3 4 0M-6 3q6 6 12 0"/>'],
    ['Advice', '#ffdccb', 'What do you wish someone had told you earlier?', '<circle cx="-4" cy="-3" r="1.8"/><path d="M2 -3h4M-5 4q5 3 10 -1"/>'],
  ];
  const face = ([, c, , f]) => `<circle r="14" fill="${c}" stroke="#072a32" stroke-width="2"/><path d="M-10 -4a10.500 10.500 0 0 1 5 -5.500" fill="none" stroke="#fff" stroke-width="2.200" stroke-linecap="round" opacity=".75"/><g fill="none" stroke="#072a32" stroke-width="2" stroke-linecap="round">${f.replaceAll('<circle', '<circle fill="#072a32" stroke="none"')}</g>`;
  const form = $('noteform'), text = $('n-text'), status = $('n-status'), send = $('n-send');
  $('kinds').innerHTML = KINDS.map((k, i) => `<label><input type="radio" name="kind" value="${k[0]}"${i ? '' : ' checked'}><svg viewBox="-16 -16 32 32" aria-hidden="true">${face(k)}</svg><span>${k[0]}</span></label>`).join('');
  $('postbox').innerHTML = `<ellipse cx="210" cy="288" rx="120" ry="9" fill="#0003"/><path d="M190 214h40v74h-40z" fill="#a97c33"/><path d="M190 214h12v74h-12z" fill="#e3b465"/>
    <g id="flag"><path d="M318 176V104" stroke="#e3b465" stroke-width="8" stroke-linecap="round"/><path d="M318 100h42l-10 14 10 14h-42z" fill="#ff4f2e"/></g>
    <path d="M100 224V150a56 56 0 0 1 56-56H264a56 56 0 0 1 56 56V224Z" fill="#ffdccb"/><path d="M100 206H320V224H100Z" fill="#e3b465"/>
    <rect x="150" y="87" width="120" height="16" rx="8" fill="#e3b465"/><rect x="158" y="91" width="104" height="8" rx="4" fill="#072a32"/>
    <g fill="#072a32"><circle cx="180" cy="146" r="7"/><circle cx="240" cy="146" r="7"/></g><path id="boxsmile" d="M190 166q20 16 40 0" fill="none" stroke="#072a32" stroke-width="5" stroke-linecap="round"/><circle cx="160" cy="164" r="9" fill="#ff4f2e" opacity=".35"/><circle cx="260" cy="164" r="9" fill="#ff4f2e" opacity=".35"/>
    <clipPath id="slot"><path d="M0-200H420V95H0Z"/></clipPath><g clip-path="url(#slot)"><g id="notedrop"><g id="noteball"></g></g></g>`;
  const kind = () => KINDS.find(k => k[0] === form.elements.kind.value);
  const size = () => 1.1 + Math.min(1, text.value.trim().length / 240) * 1.1;
  const dress = () => { const s = size(); $('noteball').innerHTML = face(kind()); $('noteball').style.transform = `translate(210px,${91 - 15 * s}px) scale(${s})`; text.placeholder = kind()[2]; };
  const rearm = () => { $('postbox').classList.remove('sent'); $('n-copy').hidden = true; dress(); };
  form.addEventListener('input', rearm);
  const subject = () => `${kind()[0]} from your portfolio`;
  const body = () => [text.value.trim(), form.elements.name.value.trim(), form.elements.email.value.trim()].filter(Boolean).join('\n\n');
  const drop = () => { $('postbox').classList.add('sent'); [4, 2, 0].forEach((k, i) => window.chime(k, i * .1)); };
  form.onsubmit = async e => {
    e.preventDefault();
    if (send.disabled) return;
    if (!text.value.trim()) { status.textContent = 'The marble is still empty. Write a few words first.'; text.focus(); return; }
    if (!NOTE_URL) {
      location.href = `mailto:${MAIL}?subject=${encodeURIComponent(subject())}&body=${encodeURIComponent(body())}`;
      drop(); $('n-copy').hidden = false;
      status.textContent = `Your mail app should open with the note inside. Press send there and it is on its way. Nothing opened? Copy the note and send it to ${MAIL}.`;
      return;
    }
    const data = new FormData(form); data.append('_subject', subject());
    send.disabled = true; status.textContent = 'Rolling…';
    try {
      const r = await fetch(NOTE_URL, { method: 'POST', body: data, headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      if (!r.ok || String((await r.json()).success) !== 'true') throw 0;
      drop(); status.textContent = 'Got it. Thank you for the marble!'; text.value = '';
    } catch { $('n-copy').hidden = false; status.textContent = `The marble got stuck and the note was not sent. Try again, or copy it and send it to ${MAIL}.`; }
    send.disabled = false;
  };
  $('n-copy').onclick = async () => { try { await navigator.clipboard.writeText(body()); status.textContent = `Copied. Send it to ${MAIL}.`; } catch { text.select(); status.textContent = 'The note is selected. Copy it from the box above.'; } };
  dress();

  /* ---------- small-screen menu ---------- */
  const menu = $('menubtn'), links = $('navlinks');
  const toggle = open => { links.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
  menu.onclick = () => toggle(!links.classList.contains('open'));
  links.onclick = () => toggle(false);
})();
