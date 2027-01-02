// Step Player and Simple Player, adapted for a scrolling rail (bencho-license.txt).
function initStepPlayer() {
  const rail = document.querySelector('[data-work-rail]');
  const player = document.querySelector('.steps');
  const toggle = player.querySelector('.demo-play');
  const dots = [...player.querySelectorAll('[data-work-dot]')];
  const slots = dots.map(button => {
    const slot = document.createElement('span');
    slot.className = 'demo-step';
    button.before(slot);
    slot.append(button);
    return slot;
  });
  const paths = [...toggle.querySelectorAll('path')];
  const playShape = paths.map(path => path.getAttribute('d'));
  const pauseShape = ['M4.5 3.5L5.5 3.5L5.5 12.5L4.5 12.5Z','M10.5 3.5L11.5 3.5L11.5 12.5L10.5 12.5Z'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const layer = document.createElement('span');
  const video = document.createElement('video');
  video.muted = video.defaultMuted = video.playsInline = true;
  video.setAttribute('aria-hidden','true');
  video.disablePictureInPicture = true;
  layer.append(video);
  const seek = document.createElement('input');
  seek.type = 'range';
  seek.min = '0';
  seek.step = '0.01';
  seek.setAttribute('aria-label','Preview position');

  // One playback preference for the entire carousel, including manual swipes.
  const stillSeconds = 4;
  let playing = !reduced.matches && !navigator.connection?.saveData;
  let card, clip, index, idle, frame, lastTime = 0, elapsed = 0;
  let scrubbing = false, visible = false, moving = false;

  function progress(time, duration) {
    if (!duration || !Number.isFinite(duration)) return;
    if (!seek.isConnected) slots[index].append(seek);
    seek.max = String(duration);
    seek.value = String(time);
    seek.setAttribute('aria-valuetext', Math.round(time*10)/10 + ' seconds');
    slots[index].style.setProperty('--played', Math.min(1,time/duration)*100+'%');
  }
  function inView() {
    return visible && !document.hidden && !document.querySelector('dialog[open]');
  }
  function canPlay() {
    return playing && !scrubbing && !moving && inView();
  }
  function next() {
    if (!canPlay()) return;
    slots[index].style.setProperty('--played','100%');
    moving = true;
    rail.dispatchEvent(new Event('work-advance'));
  }
  function tick(now) {
    if (clip) {
      if (video.paused) return;
      progress(video.currentTime, video.duration);
    } else {
      elapsed += lastTime ? (now-lastTime)/1000 : 0;
      lastTime = now;
      progress(elapsed, stillSeconds);
      if (elapsed >= stillSeconds) return next();
    }
    frame = requestAnimationFrame(tick);
  }
  function freeze() {
    cancelAnimationFrame(frame);
    lastTime = 0;
    video.pause();
  }
  function unload() {
    freeze();
    seek.remove();
    scrubbing = false;
    if (!layer.isConnected) return;
    layer.remove();
    video.removeAttribute('src');
    video.load();
  }
  function unavailable() {
    if (!layer.isConnected) return;
    // A missing or undecodable file should behave like a still cover.
    unload();
    clip = null;
    progress(0, stillSeconds);
    sync();
  }
  function sync() {
    // Luma can watch a paused project, too.
    rail.dispatchEvent(new CustomEvent('work-visibility', {detail:inView()}));
    paths.forEach((path,i) => path.setAttribute('d', (playing ? pauseShape : playShape)[i]));
    toggle.setAttribute('aria-label', playing ? 'Pause projects' : 'Play projects');
    if (!canPlay()) {
      freeze();
      return;
    }
    if (!clip) {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tick);
      return;
    }
    if (!layer.isConnected) {
      const cover = card.querySelector('.cover');
      layer.className = cover.className + ' demo-film';
      cover.after(layer);
      video.src = clip;
    }
    if (video.ended) return next();
    if (video.paused) video.play().catch(error => {
      if (error.name === 'NotAllowedError') {
        playing = false;
        sync();
      } else if (error.name !== 'AbortError') unavailable();
    });
  }
  function select() {
    const target = rail.querySelector('[data-current]');
    if (!target) return;
    const box = target.getBoundingClientRect(), bounds = rail.getBoundingClientRect();
    if (moving && Math.abs(box.left + box.width/2 - bounds.left - bounds.width/2) > 2) return;
    if (target !== card) {
      unload();
      card = target;
      clip = card.dataset.preview;
      elapsed = 0;
      index = Number(rail.dataset.index);
      if (!clip) progress(0, stillSeconds);
    }
    moving = false;
    sync();
  }
  toggle.onclick = () => {
    visible = true;
    playing = !playing;
    window.portfolioSound?.(playing ? 'resume' : 'pause');
    sync();
  };
  video.onloadeddata = () => {
    if (!layer.isConnected) return;
    layer.classList.add('ready');
    progress(video.currentTime,video.duration);
  };
  video.onerror = unavailable;
  video.onplaying = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  };
  video.onended = next;
  seek.onpointerdown = e => {
    if (e.button || !e.isPrimary) return;
    scrubbing = true;
    freeze();
    seek.setPointerCapture(e.pointerId);
  };
  seek.oninput = () => {
    if (clip) video.currentTime = seek.valueAsNumber;
    else elapsed = seek.valueAsNumber;
    progress(seek.valueAsNumber,Number(seek.max));
  };
  seek.onlostpointercapture = () => {
    scrubbing = false;
    sync();
  };
  seek.onchange = () => window.portfolioSound?.('seek');
  rail.addEventListener('scroll', () => {
    if (!moving) freeze();
    moving = true;
    clearTimeout(idle);
    idle = setTimeout(select, 130);
  }, {passive:true});
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', freeze);
  window.addEventListener('pageshow', sync);
  new IntersectionObserver(entries => {
    for (const entry of entries) visible = entry.intersectionRatio >= (visible ? .35 : .6);
    sync();
  }, {threshold:[.01,.35,.6]}).observe(rail);
  reduced.addEventListener('change', () => {
    if (reduced.matches) playing = false;
    sync();
  });
  const dialogs = new MutationObserver(sync);
  document.querySelectorAll('dialog').forEach(el => dialogs.observe(el,{attributeFilter:['open']}));
  select();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',initStepPlayer,{once:true});
else initStepPlayer();
