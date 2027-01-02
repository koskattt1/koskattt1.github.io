(() => {
  const $ = sel => document.querySelector(sel);
  const root = document.documentElement;
  const blog = $('.blog-cover');
  const pet = $('luma-pet');
  $('#telegram-code').addEventListener('toggle',e=>{
    window.portfolioSound?.(e.newState==='open'?'open':'close');
  });
  function syncTheme() {
    const suffix = root.dataset.theme === 'dark' ? '-dark' : '';
    blog.querySelector('source').srcset = '/folio/blog-mobile' + suffix + '.webp';
    blog.querySelector('img').src = '/folio/blog-desktop' + suffix + '.webp';
    pet.refresh?.();
  }
  syncTheme();
  new MutationObserver(syncTheme).observe(root,{attributes:true,attributeFilter:['data-theme']});
  const topBar = () => root.classList.toggle('scrolled',window.scrollY > 12);
  topBar();
  window.addEventListener('scroll',topBar,{passive:true});
  pet.addEventListener('keydown',e => { if(e.key === ' ') e.preventDefault(); });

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
  function report(text) {
    LumaShare.copied($('#copy'),$('#email'));
    clearTimeout(noticeTimer);
    message.textContent = text;
    noticeTimer = setTimeout(() => message.textContent='',1800);
  }
  async function copy(text, success) {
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
  const slot = $('.contact-code');
  const headerSize = pet.offsetWidth;
  let atContacts, flight = null, jumpFrame = 0, lastDockY;

  const arrival = [$('.contact-body > p'), $('.contact-telegram')];
  function clearArrival() {
    for (const element of arrival) element.getAnimations().filter(a=>a.id==='arrival').forEach(a=>a.cancel());
  }
  function anchorPet() {
    slot.classList.toggle('docked', atContacts);
    pet.classList.remove('in-flight');
    pet.style.removeProperty('transform');
  }

  function settlePet() {
    slot.classList.remove('arriving');
    flight = pet.leap = null;
    anchorPet();
    pet.refresh?.();
  }

  function jumpTo(contacts, rect, now) {
    const initial = atContacts === undefined;
    atContacts = contacts;
    clearArrival();
    slot.classList.remove('arriving');
    if (initial || reducedMotion.matches || document.hidden) return settlePet();

    // A reversal starts at the currently displayed position, even mid-jump.
    const from = pet.getBoundingClientRect();
    const interrupted = flight && !flight.landed;
    const outside = from.top >= innerHeight || from.bottom <= 0;
    const y = outside && lastDockY != null ? lastDockY : from.top + from.height/2;
    const distance = (contacts ? rect.top + rect.height/2 : headerSize/2) - y;
    if (Math.abs(distance) < 3) return settlePet();

    const duration = Math.min(460, 125 + 10*Math.sqrt(Math.abs(distance)));
    const prepare = interrupted || outside ? 0 : contacts ? 85 : 48;
    // A short push off the header, or a stronger push to reach it again.
    const launch = interrupted ? Math.max(-.6,Math.min(.6,flight.velocity))*duration
      : contacts ? -Math.sqrt(48*distance) : 1.9*distance;
    flight = {
      x:from.left + from.width/2, y, size:from.width,
      start:now, prepare, duration, launch, lastY:y, lastTime:now, velocity:0
    };
    slot.classList.remove('docked');
    pet.classList.add('in-flight');
    if (contacts) {
      slot.classList.add('arriving');
    }
    pet.leap = {gaze:contacts ? .72 : -.65, tuck:0, stretch:0};
    pet.refresh?.();
  }

  function movePet(now) {
    jumpFrame = 0;
    const r = slot.getBoundingClientRect();
    const center = r.top + r.height/2;
    // Keep a buffer between entering and leaving so small scrolls don't retrigger it.
    const visible = center < innerHeight - r.height*.59 - (atContacts ? 0 : 28) && center > 50;
    if (visible !== atContacts) jumpTo(visible,r,now);
    if (visible) lastDockY = center;
    if (!flight) return;
    if (reducedMotion.matches || document.hidden) return settlePet();

    const f = flight;
    const age = now - f.start - f.prepare;
    const leap = pet.leap;
    if (age >= f.duration) {
      // Transfer the anchor on first contact. The feet now scroll with the type
      // while the body absorbs the landing and settles over them.
      if (!f.landed) {
        f.landed = true;
        anchorPet();
        if (atContacts) {
          window.portfolioSound?.('landing');
          slot.classList.remove('arriving');
          arrival.forEach((element,i)=>element.animate([
            {opacity:0,transform:'translateY(9px)'}, {opacity:1,transform:'translateY(0)'}
          ],{id:'arrival',duration:340,delay:i*75,fill:'backwards',easing:'cubic-bezier(.18,.72,.25,1)'}));
        }
        leap.gaze = leap.tuck = 0;
        pet.refresh?.();
      }
      const t = (age - f.duration)/220;
      if (t >= 1) return settlePet();
      leap.stretch = -(atContacts ? .16 : .075)*Math.sin(2*Math.PI*t)*(1-t)**2;
    } else {
      const t = Math.max(0,age/f.duration);
      const progress = t*t*(3-2*t);
      const targetX = atContacts ? r.left + r.width/2 : root.clientWidth/2;
      const targetY = atContacts ? center : headerSize/2;
      const width = atContacts ? r.width*1.18 : headerSize;
      // Hermite interpolation preserves launch speed and brakes before touchdown.
      // The destination follows the moving heading until the feet actually land.
      const delta = targetY-f.y;
      const arrival = atContacts ? .46*delta : 0;
      const x = f.x + (targetX-f.x)*progress;
      const y = f.y + delta*progress + t*(1-t)*((1-t)*f.launch-t*arrival);
      const scale = (f.size + (width-f.size)*progress)/headerSize;
      if (now > f.lastTime) f.velocity = (y-f.lastY)/(now-f.lastTime);
      f.lastY = y;
      f.lastTime = now;
      const press = age < 0 ? Math.sin(Math.PI*(1+age/f.prepare))**2 : 0;
      leap.tuck = Math.sin(Math.PI*t)**2;
      leap.stretch = .035*leap.tuck - .088*press;
      pet.style.transform = `translate3d(${x-root.clientWidth/2}px,${y-headerSize/2}px,0) scale(${scale})`;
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
    if (dialog.open) window.portfolioSound?.('slide');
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
    window.portfolioSound?.('close');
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

// Keep one live renderer. Saved neighbours use stills rendered only on demand.
(() => {
  const pet=document.querySelector('luma-pet');
  const slot=pet.parentElement;
  const group=document.createElement('div');
  group.className='luma-group';
  group.setAttribute('role','group');
  group.setAttribute('aria-label','Saved Lumas');
  group.hidden=true;
  pet.after(group);
  const name=document.createElement('span');
  name.className='luma-tip';
  name.hidden=true;
  name.setAttribute('aria-hidden','true');
  document.body.append(name);
  let timer;
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting && entry.target.isConnected){
      const canvas=entry.target;
      observer.unobserve(canvas);
      if(pet.dataset.renderer==='webgl2')pet.drawPreview(canvas.look,canvas);
    }
  });
  function close(){
    clearTimeout(timer);
    observer.disconnect();
    group.hidden=name.hidden=true;
    group.replaceChildren();
  }
  function leave(){
    clearTimeout(timer);
    timer=setTimeout(()=>{
      if(!group.matches(':focus-within,:hover')&&!pet.matches(':hover,:focus-visible'))close();
    },180);
  }
  function label(button){
    const rect=button.getBoundingClientRect();
    name.textContent=button.getAttribute('aria-label');
    name.hidden=false;
    const margin=name.offsetWidth/2+6;
    name.style.left=Math.max(margin,Math.min(innerWidth-margin,rect.left+rect.width/2))+'px';
    name.style.top=rect.bottom+'px';
  }
  function open(){
    clearTimeout(timer);
    if(!group.hidden || slot.matches('.docked,.arriving') || pet.classList.contains('in-flight') ||
        pet.dataset.renderer!=='webgl2' || document.querySelector('dialog[open]'))return;
    const items=pet.savedLooks;
    if(!items||items.length<2)return;
    const others=items.filter(item=>item.id!==pet.lookId);
    const split=Math.floor(others.length/2);
    const below=Math.ceil(others.length/2)*49+112>innerWidth/2;
    group.classList.toggle('below',below);
    group.style.marginLeft=below?'':-(split*49+37)+'px';
    others.forEach((item,i)=>{
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-label',item.name||'Luma '+(items.length-items.indexOf(item)));
      if(!below&&i===split)button.style.marginLeft='74px';
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=104;
      canvas.look=item.look;
      button.append(canvas);
      button.onpointerenter=button.onfocus=()=>label(button);
      button.onpointerleave=button.onblur=()=>name.hidden=true;
      button.onclick=()=>{
        if(button.matches(':focus-visible'))pet.focus({preventScroll:true});
        close();
        pet.selectLook(item.id);
      };
      group.append(button);
      observer.observe(canvas);
    });
    group.hidden=false;
  }
  pet.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse')open()});
  pet.addEventListener('focus',()=>{if(pet.matches(':focus-visible'))open()});
  pet.addEventListener('lookchange',()=>{
    const visible=!group.hidden;
    close();
    if(visible && pet.matches(':hover,:focus-visible'))open();
  });
  for(const el of [pet,group]){
    el.addEventListener('pointerleave',leave);
    el.addEventListener('focusout',leave);
    el.addEventListener('keydown',event=>{
      if(event.key==='Escape'){pet.focus({preventScroll:true});close()}
    });
  }
  group.onpointerenter=()=>clearTimeout(timer);
  group.onscroll=()=>name.hidden=true;
  window.addEventListener('scroll',close,{passive:true});
  window.addEventListener('resize',close);
})();
