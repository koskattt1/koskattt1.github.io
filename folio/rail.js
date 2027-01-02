(() => {
  function initWorkRail() {
    const rail = document.querySelector('[data-work-rail]');
    const cards = rail ? Array.from(rail.querySelectorAll('[data-project]')) : [];
    if (!cards.length) return () => {};

    const requested = new URLSearchParams(location.search).get('project');
    const initial = Math.max(0, cards.findIndex(card => card.dataset.project === requested));
    const dots = Array.from(document.querySelectorAll('[data-work-dot]'));
    const titles = document.querySelectorAll('.titles h3');
    // Native scrolling and a single scale move the caption and cover as one layer.
    const captions = cards.map((card, i) => {
      const art = document.createElement('span');
      art.className = 'project-art';
      const caption = document.createElement('span');
      caption.className = 'project-caption';
      caption.setAttribute('aria-hidden','true');
      caption.append(...Array.from(titles[i].childNodes, node => node.cloneNode(true)));
      art.append(caption, card.querySelector('.cover'));
      card.append(art);
      return caption;
    });
    const status = document.querySelector('[data-work-status]');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const off = [];
    function listen(element, event, handler, options) {
      element.addEventListener(event, handler, options);
      off.push(() => element.removeEventListener(event, handler, options));
    }

    // Three turns of native snap points, but only one button per project.
    // Park each button at its nearest slot so focus, the lens and PIN stay intact.
    const count = cards.length;
    const wrap = i => ((i % count) + count) % count;
    const track = rail.querySelector('.track');
    const slots = Array.from({length: count * 3}, () => {
      const slot = document.createElement('span');
      slot.className = 'snap-slot';
      slot.setAttribute('aria-hidden', 'true');
      return slot;
    });
    track.append(...slots);
    track.classList.add('loop');
    let idle, touching = false;
    const positions = [];

    let points = [], inset = 0, current = -1, drag = null, dragged = false;
    let animation = 0, shiftUntil = 0, destination = null, lastLeft = null, autoplay = false;
    let lastMotion = 0, gaze = 0;
    const originalSnap = rail.style.scrollSnapType;
    const originalBehavior = rail.style.scrollBehavior;

    function nearest(x) {
      return points.reduce((best, point, i) =>
        Math.abs(point - x) < Math.abs(points[best] - x) ? i : best, 0);
    }

    function sync() {
      const left = rail.scrollLeft;
      const center = nearest(left);
      const i = wrap(center);
      const step = points[1] - points[0] || 1;
      if (!reduced.matches && lastLeft !== null && left !== lastLeft) {
        // Content travels opposite to scrollLeft. Smooth velocity across input devices.
        const now = performance.now();
        const elapsed = now - lastMotion;
        const dt = elapsed > 100 ? 16 : Math.max(1, elapsed);
        if (elapsed > 100) gaze = 0;
        const speed = (lastLeft - left) * 1000 / (step * dt);
        gaze += (Math.tanh(speed * .6) - gaze) * (1 - Math.exp(-dt / 48));
        lastMotion = now;
        rail.dispatchEvent(new CustomEvent('work-gaze', {detail: gaze}));
      }
      lastLeft = left;
      cards.forEach((card, n) => {
        const slot = n + count * Math.round((center - n) / count);
        // A fast fling can reach the outermost slot before scrollend.
        // Extrapolate off-screen neighbours without reading layout mid-scroll.
        const point = points[slot] ?? points[0] + step * slot;
        if (positions[n] !== slot) {
          card.style.left = (inset + point) + 'px';
          positions[n] = slot;
        }
        const x = point - left;
        const distance = Math.min(1, Math.abs(x) / step);
        const progress = reduced.matches ? Number(n !== i) : distance * distance * (3 - 2 * distance);
        dots[n]?.style.setProperty('--active', String(1 - progress));
        // Shrink towards the centre so neighbouring covers still peek in on phones.
        const art = card.firstElementChild;
        art.style.transformOrigin = x < 0 ? 'right center' : 'left center';
        art.style.scale = String(1 - .12 * progress);
        art.style.filter = 'contrast(' + (1 - .06 * progress) + ')';
        captions[n].style.opacity = String(1 - progress);
        const title = titles[n];
        if (i !== current) {
          if (n === i) title.removeAttribute('aria-hidden');
          else title.setAttribute('aria-hidden', 'true');
        }
      });
      if (i === current) return;
      // One soft detent at the chosen card. Skip intermediate cards and the automatic tour.
      if (current >= 0 && !autoplay && (destination === null || destination === i)) {
        window.portfolioSound?.('slide');
      }
      current = i;
      rail.dataset.index = String(i);
      cards.forEach((card, n) => card.toggleAttribute('data-current', n === i));
      dots.forEach((dot, n) => {
        if (n === i) dot.setAttribute('aria-current', 'true');
        else dot.removeAttribute('aria-current');
      });
      if (status) status.textContent = (i + 1) + ' / ' + cards.length;
    }

    function restoreSnap() {
      cancelAnimationFrame(animation);
      animation = 0;
      destination = null;
      autoplay = false;
      rail.style.scrollSnapType = originalSnap;
      rail.style.scrollBehavior = originalBehavior;
    }

    // Move by a whole turn only at rest, without interrupting native inertia
    // or making Luma react to the invisible change of scroll coordinates.
    function recenter() {
      if (drag || animation || touching || !points.length) return;
      const index = nearest(rail.scrollLeft);
      const middle = count + wrap(index);
      if (index === middle || Math.abs(rail.scrollLeft - points[index]) > 1) return;
      lastLeft = null;
      rail.scrollLeft = points[middle];
      sync();
    }

    // Measure the actual card centres, including fractional gaps and end padding.
    function measure() {
      const box = rail.getBoundingClientRect();
      const origin = rail.scrollLeft - box.left - box.width / 2;
      const max = Math.max(0, rail.scrollWidth - rail.clientWidth);
      const next = slots.map(card => {
        const rect = card.getBoundingClientRect();
        return Math.max(0, Math.min(max, origin + rect.left + rect.width / 2));
      });
      const padding = (box.width - slots[0].getBoundingClientRect().width) / 2;
      if (points.length && padding === inset && next.every((x, i) => Math.abs(x - points[i]) < 0.5)) return;
      inset = padding;
      points = next;
      positions.length = 0;
      lastLeft = null;
      if (!drag) {
        restoreSnap();
        rail.scrollLeft = points[count + (current < 0 ? initial : current)];
      }
      sync();
    }

    // Invert the time axis of cubic-bezier(.22, 1, .36, 1).
    function ease(t) {
      let u = t;
      for (let n = 0; n < 5; n++) {
        u -= (((.58*u - .24)*u + .66)*u - t) / ((1.74*u - .48)*u + .66);
      }
      return 1 - (1 - u) ** 3;
    }

    function go(i, velocity = null, automatic = false) {
      cancelAnimationFrame(animation);
      autoplay = automatic;
      destination = wrap(i);
      const start = rail.scrollLeft;
      const target = points.reduce((best, x, j) =>
        wrap(j) === destination && Math.abs(x - start) < Math.abs(best - start) ? x : best,
        points[count + destination]);
      const distance = target - start;
      const length = Math.abs(distance);
      const click = velocity === null;
      const speed = click ? 0 : Math.max(0, velocity * Math.sign(distance));
      const duration = click ? Math.min(550, 480 + length * .05)
        : Math.max(200, Math.min(400, 215 + length * .32 - speed * 45));
      // A monotone cubic preserves release velocity without overshooting.
      const slope = Math.min(3, speed * duration / Math.max(1, length));
      const begin = performance.now();
      rail.style.scrollSnapType = 'none';
      rail.style.scrollBehavior = 'auto';
      function settle(now) {
        const t = reduced.matches || length < 1 ? 1 : Math.min(1, (now - begin) / duration);
        const progress = click ? ease(t) : t * (slope * (1-t)**2 + t * (3-2*t));
        rail.scrollLeft = start + distance * progress;
        sync();
        if (t < 1) animation = requestAnimationFrame(settle);
        else { restoreSnap(); recenter(); }
      }
      settle(begin);
    }

    // Keep native momentum on touchscreens and trackpads. Only an explicit
    // Shift + vertical wheel gesture gets converted to a project step.
    listen(rail, 'wheel', e => {
      if (!e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.deltaX || !e.deltaY) {
        if (animation && e.deltaX) restoreSnap();
        return;
      }
      e.preventDefault();
      const now = performance.now();
      if (now >= shiftUntil) go((destination ?? current) + Math.sign(e.deltaY));
      shiftUntil = now + 125;
    }, {passive: false});

    function key(e) {
      if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.defaultPrevented) return;
      const dot = dots.indexOf(e.currentTarget);
      const card = cards.indexOf(e.target.closest('[data-project]'));
      const from = dot >= 0 ? dot : card >= 0 ? card : (destination ?? current);
      const next = {ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: cards.length - 1}[e.key];
      if (next === undefined) return;
      e.preventDefault();
      const i = wrap(next);
      if (dot >= 0) dots[i]?.focus({preventScroll: true});
      if (card >= 0) {
        const link = cards[i].matches('a,button') ? cards[i] : cards[i].querySelector('a,button');
        link?.focus({preventScroll: true});
      }
      go(i);
    }
    listen(rail, 'keydown', key);
    listen(rail, 'work-advance', () => go(current + 1, null, true));
    dots.forEach((dot, i) => {
      listen(dot, 'click', () => go(i));
      listen(dot, 'keydown', key);
    });

    // Wait for directional intent before capturing. Stationary presses,
    // context menus and modifier-clicks retain normal link behaviour.
    listen(rail, 'pointerdown', e => {
      dragged = false;
      if (animation) restoreSnap();
      if (e.pointerType !== 'mouse' || e.button !== 0 || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      drag = {id: e.pointerId, x: e.clientX, y: e.clientY, left: rail.scrollLeft, lastX: e.clientX, at: e.timeStamp, velocity: 0};
    });
    listen(rail, 'dragstart', e => { if (drag) e.preventDefault(); });
    listen(window, 'pointermove', e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = drag.x - e.clientX;
      if (!dragged) {
        if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(drag.y - e.clientY)) return;
        dragged = true;
        rail.setAttribute('data-dragging', '');
        rail.style.scrollSnapType = 'none';
        rail.style.scrollBehavior = 'auto';
        // Window listeners still carry the drag if a pointer has already left the page.
        try { rail.setPointerCapture?.(e.pointerId); } catch { /* capture unavailable */ }
      }
      const dt = Math.max(1, e.timeStamp - drag.at);
      const speed = (drag.lastX - e.clientX) / dt;
      drag.velocity += (speed - drag.velocity) * (1 - Math.exp(-dt / 35));
      drag.at = e.timeStamp;
      drag.lastX = e.clientX;
      rail.scrollLeft = drag.left + dx;
      sync();
    });
    listen(rail, 'click', e => {
      if (!dragged || e.detail === 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    function finish(e) {
      if (!drag || (e.pointerId != null && e.pointerId !== drag.id)) return;
      const start = drag;
      drag = null;
      if (!dragged) return;
      rail.removeAttribute('data-dragging');
      if (rail.hasPointerCapture?.(start.id)) rail.releasePointerCapture(start.id);
      const velocity = start.velocity * Math.exp(-Math.max(0, e.timeStamp - start.at) / 65);
      const limit = (points[1] - points[0] || 0) * .65;
      const coast = Math.max(-limit, Math.min(limit, velocity * 165));
      go(nearest(rail.scrollLeft + coast), velocity);
    }

    listen(window, 'pointerup', finish);
    listen(window, 'pointercancel', finish);
    listen(window, 'blur', finish);
    listen(rail, 'lostpointercapture', finish);
    function scheduleReset() {
      clearTimeout(idle);
      idle = setTimeout(recenter, 150);
    }
    listen(rail, 'scroll', () => { sync(); scheduleReset(); }, {passive: true});
    listen(rail, 'scrollend', recenter);
    listen(rail, 'touchstart', () => { touching = true; }, {passive:true});
    for (const name of ['touchend','touchcancel']) {
      listen(rail, name, e => { touching = !!e.touches.length; scheduleReset(); }, {passive:true});
    }
    listen(window, 'resize', measure);
    listen(reduced, 'change', sync);
    measure();
    const observer = 'ResizeObserver' in window ? new ResizeObserver(measure) : null;
    observer?.observe(rail);
    cards.forEach(card => observer?.observe(card));

    return () => {
      off.forEach(remove => remove());
      observer?.disconnect();
      clearTimeout(idle);
      slots.forEach(slot => slot.remove());
      track.classList.remove('loop');
      cards.forEach(card => {
        card.style.removeProperty('left');
        card.replaceChildren(card.querySelector('.cover'));
      });
      restoreSnap();
      rail.removeAttribute('data-dragging');
    };
  }

  let destroy;
  function mount() {
    destroy?.();
    destroy = initWorkRail();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once: true});
  else mount();
  document.addEventListener('astro:before-swap', () => destroy?.());
  document.addEventListener('astro:page-load', mount);
})();
