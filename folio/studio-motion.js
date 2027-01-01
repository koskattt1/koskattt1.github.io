/* Button motion and slider refraction adapted from millkivey/liquid-glass
   (src/button.js, src/spring.js and the soft profile of src/optics.js).
https://github.com/millkivey/liquid-glass/tree/b707f7e

MIT License

Copyright (c) 2026 millkivey

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
(() => {
  // Every thumb refracts the same horizontal rail. Trace it once at 4x,
  // then use the result as an alpha mask so the glass stays clear in any scene.
  function railMask() {
    const radius = 11, bezel = 7, depth = 9, gap = 6, ior = 1.5;
    const profile = t => (1 - (1 - t) ** 4) ** .25;
    function bendAt(d) {
      if (d >= bezel) return 0;
      const e = .001, t = Math.min(1-e, Math.max(e, d/bezel));
      const slope = (profile(t+e) - profile(t-e)) * depth/(2*e*bezel);
      const a = Math.atan(slope), b = Math.asin(Math.sin(a)/ior);
      return (profile(d/bezel)*depth + gap) * Math.tan(a-b);
    }
    const canvas = document.createElement('canvas');
    const size = canvas.width = canvas.height = radius*8;
    const ctx = canvas.getContext('2d');
    const map = ctx.createImageData(size,size);
    for (let i = 0; i < size*size; i++) {
      const x = (i%size + .5)/4 - radius, y = (Math.floor(i/size) + .5)/4 - radius;
      const r = Math.hypot(x,y);
      if (r >= radius-.5) continue;
      const sampleY = y*(1 - bendAt(radius-r)/r);
      map.data[4*i+3] = 156*Math.min(1, (1-Math.abs(sampleY))*4);
    }
    ctx.putImageData(map,0,0);
    document.documentElement.style.setProperty('--lens-map','url('+canvas.toDataURL()+')');
  }
  railMask();

  class Spring {
    constructor(x = 0) { this.x = x; this.to = x; this.v = 0; }

    /**
     * The exact answer for a damped spring after `dt` seconds, so the result does not
     * depend on the frame rate. `speed` is in radians per second (12 slow, 30 snappy),
     * `damp` is 1 for a spring that never overshoots and less for a bouncy one.
     */
    step(dt, speed, damp) {
      const z = Math.min(damp, 0.9999), k = z * speed, w = speed * Math.sqrt(1 - z * z);
      const a = this.x - this.to, b = (this.v + k * a) / w;
      const e = Math.exp(-k * dt), c = Math.cos(w * dt), s = Math.sin(w * dt);
      this.x = this.to + e * (a * c + b * s);
      this.v = e * ((b * w - a * k) * c - (a * w + b * k) * s);
      return this.x;
    }

    jump(x) { this.x = this.to = x; this.v = 0; }
    still(near = 0.05) { return Math.abs(this.x - this.to) < near && Math.abs(this.v) < near * 20; }
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const motions = new Map();
  let frame = 0, last = 0;

  // The editor replaces preset buttons on selection. Keep the
  // returning spring attached to the corresponding control across that render.
  function keyFor(el) {
    if (el.matches('.pick')) return 'pick:' + el.title;
    return el;
  }

  function tick(now) {
    const dt = last ? Math.min(.05, Math.max(.001, (now-last)/1000)) : 1/60;
    last = now;
    frame = 0;
    for (const [key, motion] of motions) {
      if (!motion.el.isConnected) {
        const replacement = [...document.querySelectorAll('.pick')]
          .find(button => keyFor(button) === key);
        if (!replacement) { motions.delete(key); continue; }
        motion.el = replacement;
      }
      const {el, press, x, y, box, compact} = motion;
      const held = press.to === 1;
      press.step(dt, held ? 26 : 17, held ? .7 : .5);
      x.step(dt, 20, held ? .9 : .5);
      y.step(dt, 20, held ? .9 : .5);
      const still = press.still(.002) && x.still() && y.still();
      if (still && !held) {
        el.style.removeProperty('transform');
        motions.delete(key);
        continue;
      }
      const w = box.width, h = box.height;
      const swell = 1 + Math.min(compact ? .055 : .105, (compact ? 6 : 12)/w) * press.x;
      const sx = swell + (.9*Math.abs(x.x) - .35*Math.abs(y.x))/w;
      const sy = swell + (.9*Math.abs(y.x) - .35*Math.abs(x.x))/h;
      el.style.transform = `translate3d(${x.x}px,${y.x}px,0) scale(${sx},${sy})`;
      if (!still) schedule();
    }
    if (!frame) last = 0;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function pull(m, e) {
    const {box, x, y, compact} = m;
    const limit = compact ? 2.5 : 6;
    const tug = (offset, size) => Math.sign(offset)*limit*
      Math.tanh(Math.max(0, Math.abs(offset) - size*.2)/(limit*6));
    x.to = tug(e.clientX - box.left - box.width/2, box.width);
    y.to = tug(e.clientY - box.top - box.height/2, box.height);
    schedule();
  }

  function begin(el, id, pointer) {
    if (reduced.matches || !el || el.matches(':disabled')) return;
    const key = keyFor(el);
    const m = motions.get(key) || {
      press:new Spring(), x:new Spring(), y:new Spring(),
      box:el.getBoundingClientRect(),
      compact:!!el.closest('.panel,.tools,#details,.motion-menu,.stage-footer')
    };
    if (m.press.to || !m.box.width || !m.box.height) return;
    motions.set(key, m);
    m.id = id;
    m.el = el;
    m.press.to = 1;
    if (pointer) pull(m, pointer);
    schedule();
  }

  function release(id, cancelled = false) {
    for (const m of motions.values()) {
      if (m.id !== id) continue;
      // Very short taps may end before the first animation frame.
      if (!cancelled && m.press.x < .35) m.press.v = Math.max(m.press.v, 14);
      m.press.to = m.x.to = m.y.to = 0;
      m.id = null;
      schedule();
    }
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    for (const m of motions.values()) m.el.style.removeProperty('transform');
    motions.clear();
  }

  document.addEventListener('pointerdown', e => {
    if (e.isPrimary && e.button === 0) begin(e.target.closest('button, a[href]'), e.pointerId, e);
  }, {passive:true});
  window.addEventListener('pointermove', e => {
    for (const m of motions.values()) if (m.id === e.pointerId) pull(m,e);
  }, {passive:true});
  window.addEventListener('pointerup', e => release(e.pointerId), true);
  window.addEventListener('pointercancel', e => release(e.pointerId, true), true);
  document.addEventListener('keydown', e => {
    if (!e.repeat && (e.key === 'Enter' || e.key === ' '))
      begin(e.target.closest(e.key === 'Enter' ? 'button, a[href]' : 'button'), e.key);
  });
  window.addEventListener('keyup', e => release(e.key), true);
  reduced.addEventListener('change', clear);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
})();
