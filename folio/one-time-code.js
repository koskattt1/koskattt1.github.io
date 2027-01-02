// Adapted from Bencho One-time code, MIT. See bencho-license.txt.
(() => {
/* ══ One-time code ════════════════════════════════════════
   Four small cells and a caret. Digits rise into their cells;
   a right code draws the cells together until they fuse into
   one capsule that says so, and a wrong one sends a shiver
   down the row and drains the digits out.

   ── SIX CELLS, ONE FIELD ────────────────────────────────
   The same call the sign-in sheet makes, for the same reasons:
   six real inputs break paste, autofill from the notification,
   backspace and screen readers. So there is one invisible
   input over the row and the cells are drawn underneath it.

   ── THE MERGE IS THE GOO'S ──────────────────────────────
   The cells sit under a blur-and-threshold filter, far enough
   apart that it never bridges them. Verifying slides them to
   the middle while a capsule grows out of the same point: as
   they close, the filter joins them, and what is left is one
   shape. Nobody draws the in-between — it is the filter
   deciding when two things are close enough to be one.

*/
  const dialog = document.querySelector('#case-pin');
  const row = dialog.querySelector('.otp');
  const field = row.querySelector('input');
  const cells = row.querySelectorAll('.otp-cell');
  const slots = row.querySelectorAll('.otp-slot');
  const capsule = row.querySelector('.capsule');
  const cursor = row.querySelector('.otp-caret');
  const verified = row.querySelector('.otp-ok');
  const status = dialog.querySelector('#pin-status');
  const n = slots.length, r = 12;
/* how long a cell takes to swell and settle when a digit lands */
const POP_MS = 260;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => {
  const u = clamp((v - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};

/* a cell, and the air between two */
const W = 36;
const H = 44;
const G = 7;
/* the capsule a right code becomes */
const CAP = 128;
/* ── the merge is a SPRING, not a tween ─────────────────
   It was a 560ms ease-in-out, which arrived and stopped. A
   spring a little under critical lets the capsule run past its
   size and come back — stretching long and thin on the way out
   and settling round — which is what makes the fuse read as
   liquid rather than as boxes sliding. Per frame at 60Hz, from
   a stiffness and a damping ratio, as spring.ts does. */
const MERGE = (() => {
  const k = 0.075;
  const zeta = 0.42;
  return { k, d: 1 - 2 * zeta * Math.sqrt(k) };
})();
const SHAKE_MS = 620;


  const rowW = n * W + (n - 1) * G;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const caret = {x: W/2, v: 0};
  const merge = {m: 0, v: 0, to: 0};
  let code = '', phase, popAt, shook, raf, timer, controller, onSuccess, point;
  function setPhase(value, message = '') {
    phase = row.dataset.phase = value;
    status.textContent = message;
    field.readOnly = value === 'ok';
    field.setAttribute('aria-invalid', String(value === 'no'));
    wake();
  }
  /* ── the one loop ────────────────────────────────────────
     Runs while something moves and stops itself after, so a
     row nobody is typing into costs nothing. */
  const wake = () => {
    if (raf) return;
    let prev = 0;
    const tick = (t) => {
      const dt = prev ? clamp((t - prev) / 16.67, 0, 2.5) : 1;
      prev = t;
      let busy = false;
      const c = code, count = n;

      /* the caret, on a spring with a little give */
      const target = Math.min(c.length, count - 1) * (W + G) + W / 2;
      const k = caret;
      if (still) { k.x = target; k.v = 0; }
      else {
        k.v += (target - k.x) * 0.2 * dt;
        k.v *= Math.pow(0.62, dt);
        k.x += k.v * dt;
        if (Math.abs(target - k.x) < 0.05 && Math.abs(k.v) < 0.05) { k.x = target; k.v = 0; }
        else busy = true;
      }

      /* the merge, sprung */
      const mg = merge;
      if (mg.m !== mg.to || mg.v !== 0) {
        if (still) { mg.m = mg.to; mg.v = 0; }
        else {
          mg.v += (mg.to - mg.m) * MERGE.k * dt;
          mg.v *= Math.pow(MERGE.d, dt);
          mg.m += mg.v * dt;
          if (Math.abs(mg.to - mg.m) < 0.0008 && Math.abs(mg.v) < 0.0008) { mg.m = mg.to; mg.v = 0; }
          else busy = true;
        }
      }

      if (!still && t - shook < SHAKE_MS + 200) busy = true;

      paint();
      if (!still && phase === 'check') busy = true;
      /* a cell still swelling from a digit keeps the loop alive */
      if (popAt.some((at) => t - at < POP_MS)) busy = true;
      raf = busy ? requestAnimationFrame(tick) : 0;
    };
    raf = requestAnimationFrame(tick);
  };


  function paint() {
  /* ── where everything is this frame ──────────────────────── */
  const now = performance.now();
  /* the raw spring runs past 0 and 1; the cells' travel is
     clamped to it, and only the capsule is allowed to take the
     overshoot, as a stretch */
  const raw = merge.m;
  const m = clamp(raw, 0, 1);
  const em = m;
  const home = (i) => i * (W + G);
  const mid = (rowW - W) / 2;
  const since = now - shook;
  const shaking = phase === "no" && since < SHAKE_MS && !still;
  const shake = (i) =>
    shaking ? 5 * Math.exp(-since / 190) * Math.sin((since / 1000) * Math.PI * 2 * 10 + i * 0.55) : 0;
  const cellX = (i) => mix(home(i), mid, em) + shake(i);
  /* ── a digit arriving ─────────────────────────────────────
     The cell that takes it swells a touch and settles: up and
     back on one half-sine, four per cent at the top. Small on
     purpose — it is an acknowledgement, not an event. */
  const pop = (i) => {
    const at = popAt[i];
    if (at === undefined) return 1;
    const u = (now - at) / POP_MS;
    return u > 0 && u < 1 ? 1 + 0.04 * Math.sin(Math.PI * u) : 1;
  };
  /* checking: a soft wave of breath through the cells */
  const breath = (i) => {
    if (phase !== "check" || still) return pop(i);
    const u = ((now % 900) / 900) * (n + 2) - i;
    return 1 - 0.07 * (u > 0 && u < 2 ? Math.sin((u / 2) * Math.PI) : 0);
  };
  const over = raw - 1;
  /* long and thin past its size, round again as it settles:
     width and height trade, so it reads as one soft thing */
  const capW = CAP * smooth(0.3, 1, m) * (1 + Math.max(-0.12, over) * 0.9);
  const capSy = 1 - Math.max(-0.12, over) * 0.55;
  /* cells round off into the capsule's pill as they close in,
     so the two shapes agree by the time the goo joins them */
  const cellR = mix(r, H / 2, smooth(0.15, 0.7, m));
  const typing = phase === "type" && document.activeElement === field;


    slots.forEach((slot, i) => {
      const move = 'translateX(' + cellX(i) + 'px)';
      cells[i].style.transform = move + ' scale(' + breath(i) + ')';
      cells[i].style.borderRadius = cellR + 'px';
      slot.style.transform = move;
      slot.style.opacity = 1 - smooth(0, .45, m);
      const d = code[i] || '';
      if (slot.textContent !== d) {
        slot.replaceChildren();
        if (d) {
          const digit = document.createElement('span');
          digit.className = 'otp-digit';
          digit.textContent = d;
          slot.append(digit);
        }
      }
      /* a wrong code drains right to left */
      if (slot.firstChild) {
        const out = phase === 'no' && !still ? smooth(0, 1, (since - 300 - (n-1-i)*45)/220) : 0;
        slot.firstChild.style.translate = '0 ' + out*8 + 'px';
        slot.firstChild.style.opacity = 1-out;
      }
    });
    capsule.style.width = capW + 'px';
    capsule.style.borderRadius = H/2 + 'px';
    capsule.style.transform = 'translateX(' + (rowW-capW)/2 + 'px) scaleY(' + capSy + ')';
    cursor.dataset.on = typing && code.length < n && m < .08;
    cursor.style.transform = 'translateX(' + (caret.x-1) + 'px) scaleX(' + (1+Math.min(5,Math.abs(caret.v)*.9)) + ')';
    verified.style.opacity = smooth(.72,1,m);
    verified.style.scale = mix(.92,1,smooth(.72,1,m));
  }
  function position() {
    if (!dialog.open) return;
    const view = window.visualViewport;
    const width = view?.width || innerWidth, height = view?.height || innerHeight;
    const anchor = point && !matchMedia('(max-width: 700px), (pointer: coarse)').matches;
    const x = anchor ? point.x : width/2, y = anchor ? point.y : height/2;
    dialog.style.left = (view?.offsetLeft || 0) + clamp(x-dialog.offsetWidth/2,12,width-dialog.offsetWidth-12) + 'px';
    dialog.style.top = (view?.offsetTop || 0) + clamp(y-dialog.offsetHeight/2,12,height-dialog.offsetHeight-12) + 'px';
  }
  async function verify() {
    if (dialog.hasAttribute('data-request-only')) return;
    setPhase('check');
    const signal = controller.signal;
    const response = await fetch('/api/case-pin', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({pin:code}), signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
    }).catch(() => null);
    if (signal.aborted || !dialog.open) return;
    if (response?.status === 204) {
      merge.to = 1;
      setPhase('ok', 'Verified');
      window.portfolioSound?.('verified');
      field.blur();
      timer = setTimeout(() => {
        const proceed = onSuccess;
        dialog.close();
        proceed();
      }, still ? 250 : 850);
    } else {
      shook = performance.now();
      const message = response?.status === 401 ? 'Incorrect PIN. Try again.' :
        response?.status === 429 ? 'Try again in a minute.' : 'Can’t verify PIN right now.';
      setPhase('no', message);
      window.portfolioSound?.('error');
      position();
      timer = setTimeout(() => {
        field.value = code = '';
        setPhase('type', message);
        field.focus({preventScroll:true});
      }, still ? 180 : SHAKE_MS + n*45);
    }
  }
  field.addEventListener('input', () => {
    if (phase !== 'type') { field.value = code; return; }
    const next = field.value.replace(/\D/g,'').slice(0,n);
    field.value = next;
    /* each new digit swells its cell — a paste runs along the row */
    if (!still) for (let i=code.length;i<next.length;i++) popAt[i]=performance.now()+(i-code.length)*45;
    code = next;
    status.textContent = '';
    position();
    wake();
    if (code.length === n) verify();
  });
  field.addEventListener('focus', wake);
  field.addEventListener('blur', wake);
  field.addEventListener('click', () => field.setSelectionRange(code.length,code.length));
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (phase !== 'ok') window.portfolioSound?.('close');
    controller.abort();
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    raf = 0;
    field.value = code = '';
    slots.forEach(slot => slot.replaceChildren());
    onSuccess = null;
  });
  window.addEventListener('resize',position);
  window.visualViewport?.addEventListener('resize',position);
  window.visualViewport?.addEventListener('scroll',position);
  window.requestCasePin = (event, proceed) => {
    point = event.detail ? {x:event.clientX,y:event.clientY} : null;
    onSuccess = proceed;
    controller = new AbortController();
    popAt = [];
    shook = -Infinity;
    caret.x = W/2;
    caret.v = merge.m = merge.v = merge.to = 0;
    field.value = code = '';
    setPhase('type');
    dialog.showModal();
    window.portfolioSound?.('open');
    position();
    field.focus({preventScroll:true});
    paint();
  };
})();
