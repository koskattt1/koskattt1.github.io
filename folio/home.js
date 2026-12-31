(() => {
  const $ = sel => document.querySelector(sel);
  const root = document.documentElement;
  const blog = $('.blog-cover');
  function syncBlogCover() {
    const suffix = root.dataset.theme === 'dark' ? '-dark' : '';
    blog.querySelector('source').srcset = '/folio/blog-mobile' + suffix + '.webp';
    blog.querySelector('img').src = '/folio/blog-desktop' + suffix + '.webp';
  }
  syncBlogCover();
  new MutationObserver(syncBlogCover).observe(root,{attributes:true,attributeFilter:['data-theme']});
  const topBar = () => root.classList.toggle('scrolled',window.scrollY > 12);
  topBar();
  window.addEventListener('scroll',topBar,{passive:true});
  $('luma-pet').addEventListener('keydown',e => { if(e.key === ' ') e.preventDefault(); });

  // Let native scrolling finish first. Only the last part of the approach
  // is assisted, and moving away from an aligned case always stays free.
  const caseFrame = $('.case-frame');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hasScrollEnd = 'onscrollend' in document;
  let lastY = window.scrollY, startY = lastY, lastTime = 0, speed = 0;
  let idle = 0, pendingEnd = 0, frame = 0, touching = false;

  function cancelAlignment() {
    clearTimeout(idle);
    cancelAnimationFrame(pendingEnd);
    cancelAnimationFrame(frame);
    pendingEnd = frame = idle = lastTime = speed = 0;
    startY = lastY = window.scrollY;
  }

  function alignWorks() {
    if (frame || touching || !lastTime) return;
    const y = window.scrollY;
    const travel = y - startY;
    const endSpeed = speed;
    cancelAlignment();
    if (reducedMotion.matches || $('dialog[open]') || window.visualViewport?.scale > 1) return;
    if (y < 12 || y + root.clientHeight >= root.scrollHeight - 2) return;
    const inset = parseFloat(getComputedStyle(root).scrollPaddingTop);
    const delta = caseFrame.getBoundingClientRect().top - inset;
    const distance = Math.abs(delta);
    // Never reverse a gesture or catch a fast pass through the section.
    if (travel * delta <= 0 || endSpeed > 1.4 || Math.abs(travel) < 4) return;
    const radius = Math.max(90, Math.min(130, (root.clientHeight - inset) * .16));
    if (distance < 2 || distance > Math.min(radius, 24 + Math.abs(travel))) return;

    const duration = 180 + 140 * Math.sqrt(distance / 130);
    const begin = performance.now();
    function settle(now) {
      const t = Math.min(1, Math.max(0, (now - begin) / duration));
      const progress = 1 - (1 - t) ** 4 * (1 + 4 * t);
      window.scrollTo({top:y + delta * progress,behavior:'instant'});
      lastY = startY = window.scrollY;
      frame = t < 1 ? requestAnimationFrame(settle) : 0;
    }
    frame = requestAnimationFrame(settle);
  }

  function fallbackEnd() {
    clearTimeout(idle);
    idle = setTimeout(alignWorks, 120);
  }
  if (hasScrollEnd) document.addEventListener('scrollend',()=>{
    if (!lastTime || frame) return;
    // Discrete wheel ticks can each emit scrollend. Wait for the next
    // paint to confirm the position has settled before consuming the samples.
    cancelAnimationFrame(pendingEnd);
    pendingEnd = requestAnimationFrame(()=>{
      pendingEnd = requestAnimationFrame(alignWorks);
    });
  });
  window.addEventListener('scroll',e=>{
    const y = window.scrollY;
    const step = y - lastY;
    if (!step || frame) return;
    cancelAnimationFrame(pendingEnd);
    const elapsed = e.timeStamp - lastTime;
    if (step * (lastY - startY) < 0) {
      startY = lastY;
      speed = 0;
    } else if (lastTime && elapsed > 0 && elapsed < 100) {
      // Use recent samples in px/ms. A single wheel tick has no duration.
      speed += (Math.abs(step) / elapsed - speed) * (1 - Math.exp(-elapsed / 45));
    } else {
      speed = 0;
    }
    lastTime = e.timeStamp;
    lastY = y;
    if (!hasScrollEnd && !touching) fallbackEnd();
  },{passive:true});
  window.addEventListener('wheel',e=>{
    if (!e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (frame) cancelAlignment();
    else if (idle) fallbackEnd();
  },{passive:true});
  window.addEventListener('touchstart',()=>{cancelAlignment();touching=true},{passive:true});
  function releaseTouch(e) {
    touching = e.touches.length > 0;
    if (!hasScrollEnd && !touching && lastTime) fallbackEnd();
  }
  window.addEventListener('touchend',releaseTouch,{passive:true});
  window.addEventListener('touchcancel',releaseTouch,{passive:true});
  for (const event of ['pointerdown','keydown','blur','pagehide']) {
    window.addEventListener(event,cancelAlignment,{passive:true});
  }
  reducedMotion.addEventListener('change',cancelAlignment);

  const email = $('#email').textContent;
  const message = $('.notice');
  let noticeTimer;
  function notify(text) {
    clearTimeout(noticeTimer);
    message.textContent = text;
    message.classList.add('visible');
    noticeTimer = setTimeout(() => message.classList.remove('visible'),2200);
  }
  async function copy(text, success, report = notify) {
    try { await navigator.clipboard.writeText(text); report(success); return; } catch {}
    const active = document.activeElement;
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;inset:0 auto auto 0;opacity:0;font-size:16px';
    ($('#share-menu').open ? $('#share-menu') : document.body).append(field);
    field.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch {}
    field.remove();
    active?.focus({preventScroll:true});
    if (ok) report(success);
    else window.prompt('Copy to clipboard',text);
  }
  $('#copy').addEventListener('click',()=>copy(email,'Email copied'));
  const pet=$('luma-pet');
  // Fly the live WebGL element. Only the last frame changes its layout anchor.
  const slot = $('.contact-code');
  const headerSize = pet.offsetWidth;
  let atContacts = false, flight = null, jumpFrame = 0, lastDockY;

  function settlePet() {
    cancelAnimationFrame(jumpFrame);
    jumpFrame = 0;
    flight = null;
    slot.classList.toggle('docked', atContacts);
    pet.classList.remove('in-flight');
    pet.style.removeProperty('transform');
    pet.flightDirection = 0;
    pet.refresh?.();
  }

  function jumpTo(contacts, rect, now) {
    const interrupted = !!flight;
    atContacts = contacts;
    if (reducedMotion.matches || document.hidden) return settlePet();
    // A quick flick can move the old anchor offscreen between two frames.
    const from = pet.getBoundingClientRect();
    const outside = from.bottom < 0 || from.top > innerHeight;
    const startY = outside && lastDockY != null ? lastDockY : from.top + from.height/2;
    const y = Math.min(innerHeight - from.height/2, Math.max(from.height/2, startY));
    const distance = Math.abs(y - (contacts ? rect.top + rect.height/2 : headerSize/2));
    flight = {
      x:from.left + from.width/2, y, size:from.width,
      start:now, prepare:interrupted || outside ? 0 : 95,
      duration:Math.min(455, 225 + distance*.32)
    };
    slot.classList.remove('docked');
    pet.classList.add('in-flight');
    pet.flightDirection = contacts ? 1 : -1;
    pet.refresh?.();
  }

  function movePet(now) {
    jumpFrame = 0;
    const r = slot.getBoundingClientRect();
    const center = r.top + r.height/2;
    // Separate thresholds prevent repeated launches near the viewport edge.
    const inset = r.height*.59 + (atContacts ? 4 : 36);
    const visible = center < innerHeight - inset && center > 50;
    if (visible !== atContacts) jumpTo(visible,r,now);
    if (visible) lastDockY = center;
    if (!flight) return;
    if (reducedMotion.matches || document.hidden) return settlePet();

    const f = flight;
    const elapsed = now - f.start;
    const age = elapsed - f.prepare;
    const landing = Math.max(0, (age - f.duration)/185);
    if (landing >= 1) return settlePet();

    const t = Math.max(0, Math.min(1, age/f.duration));
    const targetX = atContacts ? r.left + r.width/2 : root.clientWidth/2;
    const targetY = atContacts ? center : headerSize/2;
    const size = atContacts ? r.width*1.18 : headerSize;
    const ease = t*t*(3-2*t);
    const arc = Math.sin(Math.PI*t);
    const bend = Math.min(innerWidth*.14, 96, Math.abs(targetY-f.y)*.22);
    const x = f.x + (targetX-f.x)*ease + bend*Math.sin(Math.PI*ease);
    const progress = atContacts ? t*t : t*(2-t);
    const y = f.y + (targetY-f.y)*progress - Math.min(12,bend*.24)*arc;
    const width = f.size + (size-f.size)*ease;
    // Keep the feet planted during anticipation and the damped landing.
    const crouch = age<0 ? .13*Math.sin(Math.PI*elapsed/f.prepare)**2 : 0;
    const impact = .21*Math.sin(landing*2*Math.PI)*(1-landing)**2;
    const squash = crouch + impact - .065*arc;
    const scale = width/headerSize;
    const tilt = (atContacts ? 1 : -1)*9*Math.sin(2*Math.PI*t);
    pet.style.transform = `translate3d(${x-root.clientWidth/2}px,${y-headerSize/2+width*squash*.4}px,0) rotate(${tilt}deg) scale(${scale*(1+squash*.7)},${scale*(1-squash)})`;
    if (landing && pet.flightDirection) {
      pet.flightDirection = 0;
      pet.refresh?.();
    }
    queueJump();
  }
  function queueJump() {
    if (!jumpFrame) jumpFrame = requestAnimationFrame(movePet);
  }
  window.addEventListener('scroll',queueJump,{passive:true});
  window.addEventListener('resize',queueJump);
  reducedMotion.addEventListener('change',queueJump);
  document.addEventListener('visibilitychange',queueJump);
  queueJump();
  $('.share').addEventListener('click',()=>LumaShare.open(pet));
  if(LumaShare.received){
    const note=$('#gift-note');
    note.querySelector('span').textContent=LumaShare.name?'Meet '+LumaShare.name+'!':'Someone made this Luma for you.';
    note.hidden=false;
    pet.boop();
    const hide=()=>{note.hidden=true};
    note.querySelector('button').onclick=hide;
    setTimeout(()=>{
      if(!note.matches(':focus-within, :hover'))hide();
      else note.onpointerleave=()=>{if(!note.matches(':focus-within'))hide()};
    },7500);
    note.onfocusout=e=>{if(!note.contains(e.relatedTarget))hide()};
  }

  const rail = $('[data-work-rail]');
  const dots = [...document.querySelectorAll('[data-work-dot]')];
  const cards = [...rail.querySelectorAll('[data-project]')];
  const titles = [...document.querySelectorAll('.titles h3')];
  const current = () => Number(rail.dataset.index || 0);
  const dialog = $('#viewer'), shot = $('.shot'), viewerTitle = $('#case-title');
  const groups = $('#screens').content.children;
  let project = 0, page = 0, trigger;
  function change(next) {
    const screens = groups[project].children;
    page = (next + screens.length) % screens.length;
    const img = screens[page].cloneNode();
    img.draggable = false;
    shot.replaceChildren(img);
    shot.scrollTop = 0;
    $('.viewer-nav p').textContent = img.alt + ' · ' + (page+1) + ' / ' + screens.length;
  }
  function open(i) {
    project = i;
    trigger = cards[i];
    dialog.classList.toggle('mobile',groups[i].hasAttribute('data-mobile'));
    viewerTitle.replaceChildren(...Array.from(titles[i].childNodes,n=>n.cloneNode(true)));
    const url = trigger.getAttribute('data-case');
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.title = 'Read full case study in Russian';
      link.append(...viewerTitle.childNodes, $('#case-link-icon').content.cloneNode(true));
      viewerTitle.append(link);
    }
    change(0);
    dialog.showModal();
  }
  cards.forEach((card,i) => {
    card.addEventListener('click',e => {
      if (i === current() || e.detail === 0) {
        window.requestCasePin(e, () => open(i));
      }
      else dots[i].click();
    });
    card.addEventListener('focus',() => {
      if (card.matches(':focus-visible') && i !== current()) dots[i].click();
    });
  });
  $('.close').addEventListener('click',()=>dialog.close());
  $('.prev').addEventListener('click',()=>change(page-1));
  $('.next').addEventListener('click',()=>change(page+1));
  dialog.addEventListener('click',e=>{
    if (e.target === dialog || e.target === shot) dialog.close();
  });
  dialog.addEventListener('keydown',e=>{
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      change(page + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  dialog.addEventListener('close',()=>{
    if (document.activeElement === document.body && trigger?.hasAttribute('data-current')) trigger.focus({preventScroll:true});
  });
  let touch;
  shot.addEventListener('touchstart',e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },{passive:true});
  shot.addEventListener('touchend',e=>{
    if (!touch) return;
    const end=e.changedTouches[0], dx=end.clientX-touch.clientX, dy=end.clientY-touch.clientY;
    touch=null;
    if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(dy)*1.6) change(page-Math.sign(dx));
  },{passive:true});
})();

(() => {
  const clock = document.querySelector('.intro-zone time');
  const moscow = new Intl.DateTimeFormat('en-GB', {
    timeZone:'Europe/Moscow', hour:'2-digit', minute:'2-digit', second:'2-digit'
  });
  let timer;
  function tick() {
    clearTimeout(timer);
    if (document.hidden) return;
    const now = new Date();
    clock.dateTime = now.toISOString();
    clock.textContent = moscow.format(now);
    timer = setTimeout(tick, 1000 - now.getMilliseconds());
  }
  document.addEventListener('visibilitychange',tick);
  tick();
})();
