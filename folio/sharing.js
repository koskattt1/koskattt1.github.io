(() => {
  const $ = selector => document.querySelector(selector);
  const {encode,decode,cleanName}=window.LumaLooks;
  const query=new URLSearchParams(location.search);
  const received=decode(query.get('look') || query.get('luma'));
  const name=cleanName(new URLSearchParams(location.hash.slice(1)).get('name'));
  const menu=$('#share-menu'),actions=menu.querySelector('.share-actions');
  let payload,sequence=0;
  const native=$('[data-native]'),feedback=$('[data-feedback]');
  const toast=menu.querySelector('.share-toast');
  let toastTimer;
  function hideToast(){
    clearTimeout(toastTimer);
    toast?.classList.remove('visible');
  }
  async function portrait(pet,size,front=true){
    const img=new Image();
    img.src=pet.snapshot(front?0:pet.rotation);
    await img.decode();
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    canvas.getContext('2d').drawImage(img,0,0,size,size);
    return canvas;
  }
  async function publish(canvas,kind,tone){
    const body=await new Promise(resolve=>canvas.toBlob(resolve));
    const response=await fetch('/api/luma/'+kind,{method:'POST',body,headers:{'X-Card-Theme':tone},signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw Error();
    const {id}=await response.json();
    if(!new RegExp('^'+kind+'-[a-f0-9]{32}$').test(id))throw Error();
    return id;
  }
  const themes=menu.querySelectorAll('[data-card-theme]');
  function styleCard(tone){
    const card=menu.querySelector('.card-preview');
    const variant=tone==='dark'?'-dark':'';
    card.dataset.tone=tone;
    card.querySelector('source').srcset='/folio/portfolio'+variant+'.jpg';
    card.querySelector('picture img').src='/folio/portfolio-card'+variant+'.jpg';
    for(const button of themes)button.setAttribute('aria-pressed',String(button.dataset.cardTheme===tone));
  }
  function open(pet,gift=false,nickname=''){
    const isStatic=menu.hasAttribute('data-static');
    const custom=(!isStatic||gift)&&pet.dataset.renderer==='webgl2'&&(gift||pet.appearance||pet.getAttribute('coat')!=='frost');
    const canvas=custom?portrait(pet,gift?512:192):null;
    const published=new Map();
    function select(tone){
      if(!gift)styleCard(tone);
      prepare(tone);
    }
    for(const button of themes)button.onclick=()=>select(button.dataset.cardTheme);
    menu.querySelector('.portrait').hidden=true;
    select(!isStatic&&!gift&&document.documentElement.dataset.theme==='dark'?'dark':'light');
    menu.showModal();

    async function prepare(tone){
      const run=++sequence;
      const link=new URL('/',location.origin);
      const title=gift?'Meet my Luma!':document.title;
      if(tone==='dark')link.searchParams.set('preview','dark');
      if(gift){
        link.searchParams.set(menu.hasAttribute('data-static')?'look':'luma',encode({...pet.appearance,sceneTime:pet.scene.minutes}));
        if(cleanName(nickname))link.hash=new URLSearchParams({name:cleanName(nickname)}).toString();
      }
      actions.inert=true;
      actions.setAttribute('aria-busy','true');
      hideToast();
      feedback.textContent='';
      $('[data-local]').hidden=!['localhost','127.0.0.1','[::1]'].includes(link.hostname);
      const preview=menu.querySelector('.portrait');
      if(custom){
        try{
          const image=await canvas;
          if(run!==sequence)return;
          preview.src=image.toDataURL();
          preview.hidden=false;
          if(!isStatic){
            if(!published.has(tone))published.set(tone,publish(image,gift?'gift':'card',tone));
            const id=await published.get(tone);
            if(run!==sequence)return;
            link.searchParams.set('preview',id);
          }
          feedback.textContent='';
        }catch{
          if(run!==sequence)return;
          feedback.textContent='Custom preview unavailable. The link will use the standard portfolio card.';
          published.delete(tone);
          if(!gift)preview.hidden=true;
        }
      }
      const url=link.href;
      payload={title,url};
      $('[data-telegram]').href='https://t.me/share/url?url='+encodeURIComponent(url);
      $('[data-whatsapp]').href='https://wa.me/?text='+encodeURIComponent(url);
      native.hidden=!navigator.share || (navigator.canShare&&!navigator.canShare(payload));
      actions.inert=false;
      actions.removeAttribute('aria-busy');
    }
  }
  $('[data-dismiss]').onclick=()=>menu.close();
  menu.addEventListener('close',()=>{sequence++;hideToast()});
  menu.addEventListener('click',e=>{
    if(e.target!==menu)return;
    const r=menu.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)menu.close();
  });
  $('[data-link]').onclick=async()=>{
    const url=payload.url,run=sequence;
    try{await navigator.clipboard.writeText(url)}
    catch{
      if(menu.open&&run===sequence){hideToast();window.prompt('Copy link',url)}
      return;
    }
    if(!menu.open||run!==sequence)return;
    if(!toast){feedback.textContent='Link copied';return}
    clearTimeout(toastTimer);
    toast.classList.add('visible');
    toastTimer=setTimeout(hideToast,2200);
  };
  native.onclick=async()=>{
    try{await navigator.share(payload);menu.close()}
    catch(e){if(e.name!=='AbortError')feedback.textContent='Couldn’t open sharing. Try Copy link.'}
  };
  window.LumaShare={received,name,open,portrait};
})();
