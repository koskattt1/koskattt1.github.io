// Shared Web Audio cues adapted from Bencho. See bencho-license.txt.
// Each layer describes a short sound in Hz, milliseconds and linear gain.
(() => {
  const home = document.querySelector('#home-sound');
  const toggle = home || document.querySelector('#studio-sound');
  if (!toggle || !window.AudioContext) return;

  const cues = {
    pick: [
      {hz:480, to:300, glide:18, ms:23, gain:.064, atk:1},
      {hz:600, to:900, glide:40, ms:61, gain:.015, atk:12},
      {hz:960, to:600, ms:18, gain:.016, atk:1}
    ],
    tab: [
      {hz:700, to:1050, glide:12, ms:29, gain:.028, atk:1},
      {hz:3000, ms:4, gain:.042, noise:true, q:.9, atk:1}
    ],
    tick: [{hz:230, ms:49, gain:.048, atk:6}],
    // Locked (mechError) — https://bencho.dev/sounds/mech-error
    detent: [
      {hz:430, ms:18, gain:.44, noise:true, filter:'bandpass', q:4, atk:1},
      {hz:293.66, ms:71, gain:.066, atk:3},
      {hz:810.5, ms:35, gain:.02, atk:3},
      {hz:1585.8, ms:31, gain:.0066, atk:3},
      {hz:698.46, ms:55, gain:.029, atk:3},
      {hz:1927.75, ms:31, gain:.0087, atk:3},
      {hz:3771.7, ms:31, gain:.0029, atk:3},
      {hz:1830, ms:7, gain:.14, noise:true, filter:'bandpass', q:3, atk:1}
    ],
    on: [
      {hz:900, ms:9, gain:.055, noise:true, q:.9, atk:1},
      {hz:330, to:660, glide:60, ms:82, gain:.021, atk:3},
      {hz:990, to:1485, glide:20, ms:75, gain:.0046, atk:30, linear:true}
    ],
    off: [
      {hz:700, to:220, glide:70, ms:95, gain:.032, atk:4},
      {hz:1200, ms:4, gain:.042, noise:true, q:.9, atk:1}
    ],
    bounce: [
      {hz:260, to:430, glide:40, ms:70, gain:.045, atk:3},
      {hz:430, to:350, ms:60, gain:.02, at:42, atk:3}
    ],
    // A lower Boing with the soft friction of Card slide.
    slide: [
      {hz:154, to:246, glide:38, ms:96, gain:.058, atk:5},
      {hz:302, to:224, glide:51, ms:82, gain:.024, at:36, atk:4},
      {hz:960, to:1610, ms:83, gain:.008, noise:true, filter:'bandpass', q:1, atk:16, linear:true}
    ],
    // Inhale and Exhale, softened for small panels and the QR popover.
    open: [
      {hz:580, to:1330, ms:99, gain:.042, noise:true, filter:'bandpass', q:1.4, atk:29, linear:true},
      {hz:440, ms:146, gain:.014, atk:28, linear:true},
      {hz:880, ms:90, gain:.003, atk:24, linear:true}
    ],
    close: [
      {hz:1250, to:515, ms:77, gain:.036, noise:true, filter:'bandpass', q:1.4, atk:20, linear:true},
      {hz:262, ms:98, gain:.025, atk:4}
    ],
    // Bencho Card fan / Card gather. One edge per card, in opening order.
    fan: [
      cardEdge(2100, 0, .058), cardEdge(2370, 26, .052), cardEdge(2260, 49, .048),
      cardEdge(2720, 75, .044), cardEdge(2500, 98, .04),
      {hz:1500, to:2160, ms:120, gain:.017, noise:true, filter:'bandpass', q:1, atk:20, linear:true}
    ],
    gather: [
      cardEdge(2600, 0, .046), cardEdge(2350, 20, .043),
      cardEdge(2400, 38, .04), cardEdge(1910, 57, .037),
      {hz:1170, ms:26, gain:.055, noise:true, q:-3, atk:2, at:84}
    ],
    place: [
      {hz:2110, to:880, ms:69, gain:.014, noise:true, filter:'bandpass', q:1, atk:9, linear:true},
      {hz:245, to:168, glide:32, ms:72, gain:.043, atk:3, at:39},
      {hz:1060, ms:26, gain:.046, noise:true, q:-3, atk:2, at:39}
    ],
    copied: [
      {hz:660, ms:72, gain:.021, atk:4},
      {hz:880, ms:147, gain:.015, atk:4, at:54}
    ],
    verified: [
      {hz:440, to:660, glide:77, ms:212, gain:.022, atk:5},
      {hz:880, to:1320, glide:77, ms:91, gain:.005, atk:5}
    ],
    error: [
      {hz:165, to:101, ms:142, gain:.058, atk:4},
      {hz:414, ms:31, gain:.012, atk:3}
    ],
    resume: [
      {hz:261, to:371, glide:31, ms:62, gain:.033, atk:3},
      {hz:1480, ms:9, gain:.032, noise:true, q:.8, atk:1}
    ],
    pause: [
      {hz:318, to:218, glide:28, ms:57, gain:.034, atk:3},
      {hz:1060, ms:9, gain:.033, noise:true, q:.8, atk:1}
    ],
    landing: [
      {hz:145, to:86, glide:38, ms:128, gain:.076, atk:4},
      {hz:290, to:172, glide:38, ms:87, gain:.028, atk:4},
      {hz:850, ms:30, gain:.032, noise:true, q:-3, atk:3}
    ],
    saved: [
      {hz:1500, ms:5, gain:.024, noise:true, q:-3, atk:1},
      {hz:392, ms:500, gain:.032, atk:3},
      {hz:393.2, ms:465, gain:.015, atk:3},
      {hz:1081.92, ms:235, gain:.0095, atk:3},
      {hz:2116.8, ms:143, gain:.0032, atk:3}
    ]
  };

  function cardEdge(hz, at, gain) {
    return {hz, at, gain, ms:10, noise:true, filter:'bandpass', q:3, atk:1};
  }

  const key = 'ck.luma.sound';
  let enabled = true, context, noise, lastTick = -Infinity;
  let detentBuffer, nextDetent = 0;
  function readPreference() {
    try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
    if (!enabled && context) release();
    sync();
  }
  readPreference();
  function sync() {
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = enabled ? 'Mute sounds' : 'Turn on sounds';
  }
  function release() {
    context?.close().catch(() => {});
    context = noise = null;
    nextDetent = 0;
  }
  function audioContext() {
    return context ??= new AudioContext({latencyHint:'interactive'});
  }
  window.addEventListener('pagehide', release);
  window.addEventListener('pageshow', readPreference);
  window.addEventListener('storage', e => {
    if (e.key === key || e.key === null) readPreference();
  });
  // Warm up the device on the first press. Only a committed action makes a sound.
  function prepare(e) {
    if (!enabled || document.hidden || toggle.contains(e.target)) return;
    if (e.type === 'pointerdown' && (!e.isPrimary || e.button !== 0)) return;
    if (!home && !e.target.closest('button, luma-pet, input[type=range], .sync, .ruler')) return;
    try {
      const ctx = audioContext();
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (e.target.closest('.ruler')) detentBuffer ??= renderDetent(ctx.sampleRate);
    } catch {}
  }
  for (const event of ['pointerdown','keydown','touchend']) {
    document.addEventListener(event, prepare, {capture:true, passive:true});
  }
  function layer(ctx, n, start) {
    const t = start + (n.at || 0) / 1000;
    const end = t + n.ms / 1000;
    const gain = ctx.createGain();
    let source;
    if (n.noise) {
      if (!noise) {
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .16), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = n.filter || 'lowpass';
      filter.frequency.setValueAtTime(n.hz, t);
      if (n.to) filter.frequency.exponentialRampToValueAtTime(n.to, end);
      filter.Q.value = n.q;
      source.connect(filter).connect(gain);
    } else {
      source = ctx.createOscillator();
      source.frequency.setValueAtTime(n.hz, t);
      if (n.to) source.frequency.exponentialRampToValueAtTime(n.to, t + (n.glide || n.ms) / 1000);
      source.connect(gain);
    }
    const peak = n.gain * (home ? .54 : .65);
    gain.gain.setValueAtTime(.0001, t);
    if (n.linear) gain.gain.linearRampToValueAtTime(peak, t + n.atk / 1000);
    else gain.gain.exponentialRampToValueAtTime(peak, t + n.atk / 1000);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    gain.connect(ctx.destination);
    if (n.noise) source.start(t, Math.random() * .035);
    else source.start(t);
    source.stop(end + .005);
  }
  // Render the eight layers once so a fast turn costs just one short
  // buffer source per mark, even while the 3D preview is moving.
  async function renderDetent(rate) {
    try {
      const offline = new OfflineAudioContext(1, Math.ceil(.08 * rate), rate);
      for (const note of cues.detent) layer(offline, note, 0);
      return await offline.startRendering();
    } catch {
      return null;
    }
  }
  function playDetents(ctx, buffer, count) {
    const now = ctx.currentTime + .004;
    const start = Math.max(now, nextDetent);
    // Spread skipped marks over a short window without building a backlog.
    const spacing = Math.min(.014, (now + .036 - start) / (count + 1));
    const gain = ctx.createGain();
    gain.gain.value = .64 * Math.sqrt(spacing / .014);
    gain.connect(ctx.destination);
    for (let i = 0; i < count; i++) {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start(start + i * spacing);
    }
    nextDetent = start + count * spacing;
  }
  async function play(name, count = 1) {
    if (!enabled || document.hidden) return;
    const now = performance.now();
    if (name === 'tick') {
      if (now - lastTick < 90) return;
      lastTick = now;
    }
    let ctx;
    try {
      ctx = audioContext();
      if (name === 'detent') {
        if (ctx.state !== 'running') return;
        const buffer = await (detentBuffer ??= renderDetent(ctx.sampleRate));
        if (buffer && ctx === context && !document.hidden && performance.now() - now < 80)
          playDetents(ctx, buffer, count);
        return;
      }
      if (ctx.state !== 'running') {
        // A swipe or touchdown may come before a browser unlocks audio.
        // Don't enqueue it for a later click.
        if (home && !navigator.userActivation?.isActive) return;
        await ctx.resume();
      }
      // Ignore a late unlock after the user muted audio or left the page.
      if (ctx !== context || document.hidden || performance.now() - now > (home ? 120 : 300)) return;
      const start = ctx.currentTime + .005;
      for (const note of cues[name]) layer(ctx, note, start);
    } catch {
      if (ctx === context) release();
    }
  }
  toggle.onclick = () => {
    enabled = !enabled;
    sync();
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    if (enabled) play('on');
    else release();
  };
  toggle.hidden = false;
  if (!home) {
    window.studioSound = play;
    return;
  }
  const aliases = {light:'on', dark:'off', luma:'bounce', seek:'tick'};
  let lastCue, lastAt = -Infinity;
  window.portfolioSound = action => {
    if (!enabled || document.hidden) return;
    const cue = aliases[action] || action;
    if (!cues[cue]) return;
    const now = performance.now();
    const gap = cue === 'slide' ? 165 : 110;
    if (now - lastAt < (cue === lastCue ? gap : 40)) return;
    lastCue = cue;
    lastAt = now;
    play(cue);
  };
})();
