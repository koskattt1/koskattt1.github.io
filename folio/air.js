// Studio particles stay above the floor.
(() => {
  const sky = document.querySelector('.sky');
  const layer = document.createElement('div');
  layer.className = 'air';
  layer.setAttribute('aria-hidden','true');
  const small = matchMedia('(max-width: 780px)');
  function refresh() {
    const mode = document.body.dataset.air;
    if (!mode) {
      layer.remove();
      layer.replaceChildren();
      return;
    }
    const count = small.matches ? 16 : 32;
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
      const x = 3+u*(jump ? (small.matches ? 12 : 29) : 43);
      const y = jump ? 94+v*5 : 9+v*83;
      const size = .68+v*.68;
      el.className = jump ? 'cricket' : feature && mode!=='crickets' ? mode : 'speck';
      el.style.cssText = (side===1?'left:':'right:')+x+'%;top:'+y+'%;'+
        '--direction:'+side+';--size:'+size+';--delay:-'+(u*19+2)+'s;--period:'+(7+v*9)+'s';
      fragment.append(el);
    }
    layer.replaceChildren(fragment);
    if (!layer.isConnected) sky.prepend(layer);
  }
  new MutationObserver(refresh).observe(document.body,{attributes:true,attributeFilter:['data-air']});
  small.addEventListener('change',refresh);
  refresh();
})();
