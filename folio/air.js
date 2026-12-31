// Decorative only. The studio has a floor, the portfolio keeps the reading column clear.
(() => {
  const sky = document.querySelector('.sky');
  const source = sky ? document.body : document.documentElement;
  const key = sky ? 'data-air' : 'data-personal';
  const layer = document.createElement('div');
  layer.className = 'air';
  layer.setAttribute('aria-hidden','true');
  const small = matchMedia('(max-width: 780px)');
  function refresh() {
    const mode = source.getAttribute(key);
    if (!mode) {
      layer.remove();
      layer.replaceChildren();
      return;
    }
    const count = (sky ? 32 : 20) / (small.matches ? 2 : 1);
    if (layer.dataset.mode === mode && layer.childElementCount === count) return;
    layer.dataset.mode = mode;
    const fragment = document.createDocumentFragment();
    for (let i=0; i<count; i++) {
      const el = document.createElement('i');
      const feature = i%4 === 0 || i%4 === 3;
      const jump = mode==='crickets' && i%9===0;
      const side = i%2===0 ? 1 : -1;
      // Offset each side independently so glints do not line up or move in unison.
      const u = (i*.754878+.28+.095*Math.sin(4*i))%1, v = (i*.56984+.23)%1;
      const x = sky ? 3+u*(jump ? (small.matches ? 12 : 29) : 43) : 1+u*(small.matches ? 3 : 19);
      const y = sky && jump ? 94+v*5 : 9+v*83;
      const size = (sky ? 1 : .73) * (.68+v*.68);
      el.className = jump ? 'cricket' : feature && mode!=='crickets' ? mode : 'speck';
      el.style.cssText = (side===1?'left:':'right:')+x+'%;top:'+y+'%;'+
        '--direction:'+side+';--size:'+size+';--delay:-'+(u*19+2)+'s;--period:'+(7+v*9)+'s';
      fragment.append(el);
    }
    layer.replaceChildren(fragment);
    if (!layer.isConnected) (sky || document.body).prepend(layer);
  }
  new MutationObserver(refresh).observe(source,{attributes:true,attributeFilter:[key]});
  small.addEventListener('change',refresh);
  refresh();
})();
