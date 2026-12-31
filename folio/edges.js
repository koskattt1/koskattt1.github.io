/* Edge lens. Each edge sees a narrow strip of the original covers. No screenshots,
   texture requests or pixel reads. The right strip uses the left one's coordinates. */
(() => {
  const rail = document.querySelector('[data-work-rail]');
  const cards = [...rail.querySelectorAll('[data-project] img')];
  const sides = [...document.querySelectorAll('.edge')].map(el => el.getContext('2d'));
  if (sides.some(c => !c)) return;
  const layer = () => document.createElement('canvas').getContext('2d', {alpha: false});
  const art = layer(), source = layer(), tint = layer();
  const colors = ['#ff0000','#00ff00','#0000ff'];
  let w, h, width, height, pad, radius, bleed, scale, backdrop, mask;
  let frame = 0, visible = true, frames = [];
  function measure() {
    width = rail.clientWidth;
    height = cards[0].closest('[data-project]').clientHeight;
    if (!width || !height) return;
    const gap = (width - cards[0].closest('[data-project]').getBoundingClientRect().width) * .5;
    const zone = Math.max(0, Math.round(Math.min(width * .10, 200, gap * .4)));
    scale = zone < 90 ? 1.3 : Math.min(1, 215 / zone);
    bleed = 16;
    w = Math.round(zone * scale);
    h = Math.round((height + 2 * bleed) * scale);
    pad = Math.ceil(w * .24);
    radius = parseFloat(getComputedStyle(cards[0].parentNode).borderTopLeftRadius) || 0;
    for (const ctx of [art, source, tint, ...sides]) {
      const edge = sides.includes(ctx);
      ctx.canvas.width = edge ? w : w + pad;
      ctx.canvas.height = h;
      if (edge) {
        ctx.canvas.style.width = zone + 'px';
        ctx.canvas.style.height = height + 2 * bleed + 'px';
      }
    }
    mask = sides[0].createLinearGradient(0,0,w,0);
    mask.addColorStop(0,'#000');
    mask.addColorStop(.54,'#000');
    mask.addColorStop(.8,'rgba(0,0,0,.54)');
    mask.addColorStop(1,'transparent');
    draw();
  }
  function strip(ctx, flip, rects) {
    ctx.clearRect(0,0,w,h);
    const lefts = rects.map(r => flip ? width - r.right : r.left);
    if (!lefts.some((x,i) => x < w / scale && x + rects[i].width > -pad / scale)) return;
    art.fillStyle = backdrop;
    art.fillRect(0,0,w+pad,h);
    art.save();
    art.translate(pad,bleed*scale);
    art.scale(scale,scale);
    cards.forEach((img, i) => {
      const x = lefts[i], {width: cw,height: ch} = rects[i];
      if (x * scale >= w || (x+cw) * scale <= -pad || !img.naturalWidth) return;
      art.save();
      art.translate(x,(height - ch) / 2);
      if (flip) { art.translate(cw,0); art.scale(-1,1); }
      art.beginPath();
      if (art.roundRect) art.roundRect(0,0,cw,ch,radius * ch / height);
      else art.rect(0,0,cw,ch);
      art.clip();
      // Match the top-centred cover crop, including on tall screens.
      const fit = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const drawn = img.naturalWidth * fit;
      const collage = img.parentNode.classList.contains('blog-cover');
      const frame = frames[i];
      if (frame) {
        const bg = art.createLinearGradient(0,0,0,ch);
        bg.addColorStop(0,frame.sky);
        bg.addColorStop(1,frame.base);
        art.fillStyle = bg;
        art.fillRect(0,0,cw,ch);
        art.beginPath();
        const start = (cw - drawn) / 2 + frame.left * fit;
        const size = drawn - (frame.left + frame.right) * fit;
        const corner = frame.corner * fit;
        if (art.roundRect) art.roundRect(start,frame.top*fit,size,ch,[corner,frame.right ? corner : 0,0,0]);
        else art.rect(start,frame.top*fit,size,ch);
        art.clip();
        if (!frame.right && document.documentElement.dataset.theme === 'dark') art.filter = 'brightness(.87)';
      }
      const drawnHeight = img.naturalHeight * fit;
      art.drawImage(img,(cw - drawn) / 2,collage ? (ch-drawnHeight)*.28 : 0,drawn,drawnHeight);
      art.restore();
    });
    art.restore();

    // Channel offsets grow linearly towards the glass edge. The inner edge
    // is invariant, as are all pixels of the selected cover at rest.
    source.fillStyle = '#000';
    source.fillRect(0,0,w+pad,h);
    source.globalCompositeOperation = 'lighter';
    for (let i=0; i<3; ++i) {
      tint.globalCompositeOperation = 'source-over';
      tint.drawImage(art.canvas,0,0);
      tint.globalCompositeOperation = 'multiply';
      tint.fillStyle = colors[i];
      tint.fillRect(0,0,w+pad,h);
      const shift = (i-1) * Math.min(w * .023, 4);
      source.drawImage(tint.canvas,shift,0,w+pad-shift,h);
    }
    source.globalCompositeOperation = 'source-over';

    // A small fan of exposures with a common focal point produces a horizontal
    // smear (strongest at the last 10% of the viewport) and a softer vertical one.
    const samples = w > 65 ? 19 : 9;
    const span = Math.min(w*.205,57*scale);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i=0; i<samples; i++) {
      const t = 2*i/(samples-1)-1;
      const stretch = span*(.68+t);
      const dy = (.5 + t) * Math.min(9.5*scale,w*.068);
      ctx.globalAlpha = (1 + .38 * Math.cos(Math.PI*t)) / (samples-.38);
      ctx.drawImage(source.canvas, -pad-stretch, -dy, w+pad+stretch, h+2*dy);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = 1;
    ctx.fillStyle = mask;
    ctx.fillRect(0,0,w,h);
    ctx.restore();
  }
  function draw() {
    frame = 0;
    if (!visible || !w || !h) return;
    const rects = cards.map(img => img.getBoundingClientRect());
    strip(sides[0],false,rects);
    strip(sides[1],true,rects);
  }
  function schedule() {
    if (!frame && visible) frame = requestAnimationFrame(draw);
  }
  function recolor() {
    const {theme, personal} = document.documentElement.dataset;
    frames = theme === 'dark' || personal ? cards.map(img => {
      const style = getComputedStyle(img.parentNode);
      const get = name => style.getPropertyValue('--'+name).trim();
      return {sky:get('sky'),base:get('base'),left:+get('left'),right:+get('right'),top:+get('top'),corner:+get('corner')};
    }) : [];
    backdrop = getComputedStyle(document.documentElement).backgroundColor;
    draw();
  }
  rail.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',measure,{passive:true});
  window.addEventListener('load',measure,{once:true});
  window.addEventListener('pageshow',measure);
  new MutationObserver(recolor).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-personal']});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) draw();
    },{rootMargin:'120px'}).observe(rail);
  }
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    observer.observe(rail);
    observer.observe(cards[0].closest('[data-project]'));
  }
  cards.forEach(img => img.addEventListener('load',draw));
  recolor();
  measure();
})();
