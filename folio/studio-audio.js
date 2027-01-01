// Web Audio cues adapted from Bencho's Plop, Drip, Notch, Cork, Gulp, Boing, Thud and Glass.
// Each layer describes a short sound in Hz, milliseconds and linear gain.
(() => {
  const toggle = document.querySelector('#studio-sound');
  if (!window.AudioContext) return;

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

  const key = 'ck.luma.sound';
  let enabled = true, context, noise, lastTick = -Infinity;
  let detentBuffer, nextDetent = 0;
  function readPreference() {
    try { enabled = localStorage.getItem(key) !== 'off'; } catch {}
    if (!enabled && context) release();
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
  if (!toggle) {
    // Prepare on a gesture or at takeoff. Never queue a blocked touchdown
    // to play later when a different interaction unlocks the audio device.
    function prepare() {
      if (!enabled || document.hidden || context?.state === 'running') return;
      try {
        const ctx = audioContext();
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch {}
    }
    for (const event of ['pointerdown','keydown','touchend']) {
      document.addEventListener(event, prepare, {passive:true});
    }
    window.addEventListener('pageshow', readPreference);
    window.addEventListener('storage', e => {
      if (e.key === key || e.key === null) readPreference();
    });
    window.lumaLanding = {
      prepare,
      play() { if (context?.state === 'running') play('landing'); }
    };
    return;
  }
  // Warm up the device on the first press. Only a committed action makes a sound.
  document.addEventListener('pointerdown', e => {
    if (!enabled || !e.isPrimary || e.button !== 0 || toggle.contains(e.target)) return;
    if (!e.target.closest('button, luma-pet, input[type=range], .sync, .ruler')) return;
    try {
      const ctx = audioContext();
      if (e.target.closest('.ruler')) {
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
        detentBuffer ??= renderDetent(ctx.sampleRate);
      }
    } catch {}
  }, {passive:true});
  function layer(ctx, n, start) {
    const t = start + (n.at || 0) / 1000;
    const end = t + n.ms / 1000;
    const gain = ctx.createGain();
    let source;
    if (n.noise) {
      if (!noise) {
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .03), ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = n.filter || 'lowpass';
      filter.frequency.value = n.hz;
      filter.Q.value = n.q;
      source.connect(filter).connect(gain);
    } else {
      source = ctx.createOscillator();
      source.frequency.setValueAtTime(n.hz, t);
      if (n.to) source.frequency.exponentialRampToValueAtTime(n.to, t + (n.glide || n.ms) / 1000);
      source.connect(gain);
    }
    const peak = n.gain * .65;
    gain.gain.setValueAtTime(.0001, t);
    if (n.linear) gain.gain.linearRampToValueAtTime(peak, t + n.atk / 1000);
    else gain.gain.exponentialRampToValueAtTime(peak, t + n.atk / 1000);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    gain.connect(ctx.destination);
    source.start(t);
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
    try {
      const ctx = audioContext();
      if (name === 'detent') {
        if (ctx.state !== 'running') return;
        const buffer = await (detentBuffer ??= renderDetent(ctx.sampleRate));
        if (buffer && ctx === context && !document.hidden && performance.now() - now < 80)
          playDetents(ctx, buffer, count);
        return;
      }
      if (ctx.state !== 'running') await ctx.resume();
      // Ignore a late unlock after the user muted audio or left the page.
      if (ctx !== context || document.hidden || performance.now() - now > 300) return;
      const start = ctx.currentTime + .005;
      for (const note of cues[name]) layer(ctx, note, start);
    } catch {
      // The editor must still work if the audio device is unavailable.
      release();
    }
  }
  toggle.onclick = () => {
    enabled = !enabled;
    sync();
    try { localStorage.setItem(key, enabled ? 'on' : 'off'); } catch {}
    if (enabled) play('on');
    else release();
  };
  sync();
  toggle.hidden = false;
  window.studioSound = play;
})();
