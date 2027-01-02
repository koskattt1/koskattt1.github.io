// Transient visuals only. Choosing, deleting, saving and exporting all work
// synchronously, independently of animation duration or reduced motion.
window.studioEffects=(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const ease='cubic-bezier(.22,.72,.18,1)';
  const center=rect=>({x:rect.left+rect.width/2,y:rect.top+rect.height/2});
  const clamp=x=>Math.max(0,Math.min(1,x));
  let entry;
  function arrive(pet,origin){
    entry?.cancel();
    if(reduced.matches)return;
    const start=center(origin),box=pet.getBoundingClientRect(),end=center(box);
    const x=start.x-end.x,y=start.y-end.y;
    const scale=Math.min(.65,origin.width/box.width);
    entry=pet.animate([
      {transform:'translate('+x+'px,'+y+'px) scale('+scale+')',opacity:.55,easing:'cubic-bezier(.18,.6,.2,1)'},
      {transform:'translate(0,-6px) scale(1.035)',opacity:1,offset:.72,easing:ease},
      {transform:'none'}
    ],{duration:490,id:'preset-arrival'});
  }

  // A small, short-lived canvas in viewport coordinates. Never resize the live stage.
  function overlay(left,top,width,height){
    const layer=document.createElement('canvas');
    const scale=Math.min(2,devicePixelRatio);
    layer.width=width*scale;
    layer.height=height*scale;
    layer.setAttribute('aria-hidden','true');
    layer.style.cssText='position:fixed;pointer-events:none;z-index:12;';
    Object.assign(layer.style,{left:left+'px',top:top+'px',width:width+'px',height:height+'px'});
    document.body.append(layer);
    const pen=layer.getContext('2d');
    pen.scale(scale,scale);
    return pen;
  }
  function animate(pen,duration,paint,finish){
    const start=performance.now();
    function frame(now){
      const t=clamp((now-start)/duration);
      if(t===1||reduced.matches||document.hidden){
        pen.canvas.remove();
        finish?.();
        return;
      }
      pen.clearRect(0,0,pen.canvas.width,pen.canvas.height);
      paint(t);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function removePreset(list,source,coat){
    if(reduced.matches)return;
    const before=new Map(Array.from(list.children,tile=>[tile.dataset.source,tile.getBoundingClientRect()]));
    const art=Array.from(list.children).find(tile=>tile.dataset.source===source)?.querySelector('canvas');
    if(art){
      const rect=art.getBoundingClientRect();
      const pixels=art.getContext('2d').getImageData(0,0,art.width,art.height).data;
      const dots=[];
      for(let y=2;y<art.height;y+=5)for(let x=2;x<art.width;x+=5){
        const i=4*(y*art.width+x);
        if(pixels[i+3]<64)continue;
        dots.push({
          x:95+x*rect.width/art.width,y:107+y*rect.height/art.height,
          color:Math.random()<.24?coat:'rgb('+pixels[i]+','+pixels[i+1]+','+pixels[i+2]+')',
          delay:.18*(1-y/art.height)+Math.random()*.18,drift:25+Math.random()*62,
          lift:15+Math.random()*86,size:1.2+Math.random()*1.8
        });
      }
      const direction=rect.left>innerWidth*.7?-1:1;
      const pen=overlay(rect.left-95,rect.top-107,rect.width+190,rect.height+120);
      animate(pen,720,t=>{
        for(const d of dots){
          const u=clamp((t-d.delay)/.64);
          pen.globalAlpha=1-u*u;
          pen.fillStyle=d.color;
          const size=d.size*(1-u*.7);
          pen.fillRect(d.x+direction*u*u*d.drift,d.y-u*d.lift+4*Math.sin(8*u),size,size);
        }
      });
    }
    return ()=>{
      for(const tile of list.children){
        const from=before.get(tile.dataset.source);
        if(!from)continue;
        const to=tile.getBoundingClientRect();
        const dx=from.left-to.left,dy=from.top-to.top;
        if(dx||dy)tile.animate([
          {transform:'translate('+dx+'px,'+dy+'px)'},{transform:'none'}
        ],{duration:350,delay:100,fill:'backwards',easing:ease});
      }
    };
  }

  // Lower rows of the image reach the icon first, narrowing into its opening.
  let lastDownload=0;
  async function download(pet,button,url){
    if(reduced.matches)return;
    const id=++lastDownload;
    const image=new Image();
    image.src=url;
    try{await image.decode()}catch{return}
    if(id!==lastDownload)return;
    const rect=pet.getBoundingClientRect(),start=center(rect),end=center(button.getBoundingClientRect());
    const size=Math.min(rect.width*.56,196);
    const left=Math.min(start.x,end.x)-size,top=Math.min(start.y,end.y)-size;
    const pen=overlay(left,top,Math.abs(start.x-end.x)+2*size,Math.abs(start.y-end.y)+2*size);
    function point(t){
      const progress=t*t;
      return {x:start.x+(end.x-start.x)*progress+Math.sin(t*Math.PI)*size*.46,
        y:start.y+(end.y-start.y)*progress-Math.sin(t*Math.PI)*size*.18};
    }
    animate(pen,690,t=>{
      if(id!==lastDownload)return;
      const p=point(t);
      pet.watchPoint(p);
      pen.globalAlpha=clamp(t*8)*clamp((1-t)*10)*.92;
      const slice=row=>{
        const u=clamp(t*1.16+(row-1)*.16);
        const pos=point(u);
        const width=size*(1-u**2)*(.82+.18*Math.sin(Math.PI*u));
        return {x:pos.x-left-width/2,y:pos.y-top+(row-.5)*width,width};
      };
      let a=slice(0);
      for(let j=1;j<=48;j++){
        const b=slice(j/48);
        if(a.width>0)pen.drawImage(image,0,(j-1)*image.height/48,image.width,image.height/48,
          a.x,a.y,a.width,Math.max(0,b.y-a.y)+.6);
        a=b;
      }
    },()=>{
      if(id!==lastDownload)return;
      pet.watchPoint(null);
      if(!reduced.matches)button.querySelector('svg').animate(
        [{transform:'scale(1)'},{transform:'scale(.78) translateY(2px)'},{transform:'scale(1.13)'},{transform:'none'}],260);
    });
  }

  let reels;
  function stopName(){
    reels?.remove();
    reels=null;
  }
  function rollName(input,old){
    stopName();
    if(reduced.matches)return;
    const before=Array.from(old),after=Array.from(input.value);
    const length=Math.max(before.length,after.length);
    const strip=document.createElement('span');
    strip.className='name-reels';
    strip.setAttribute('aria-hidden','true');
    reels=strip;
    input.after(strip);
    for(let i=0;i<length;i++){
      const reel=document.createElement('span');
      const last=after[i]||'';
      for(const letter of [before[i],after[(i+3)%after.length],after[(i+1)%after.length],last]){
        const cell=document.createElement('span');
        cell.textContent=letter||'';
        reel.append(cell);
      }
      strip.append(reel);
    }
    Array.from(strip.children).forEach((reel,i)=>{
      const end=reel.lastChild.getBoundingClientRect().width;
      const start=reel.firstChild.getBoundingClientRect().width;
      const motion=reel.animate([
        {transform:'none',width:start+'px'},{transform:'translateY(-75%)',width:end+'px'}],
        {duration:410,delay:i*19,easing:'cubic-bezier(.23,.7,.19,1)',fill:'both'});
      if(i===length-1)motion.onfinish=()=>{if(reels===strip)stopName()};
    });
  }
  return {arrive,removePreset,download,rollName,stopName};
})();
