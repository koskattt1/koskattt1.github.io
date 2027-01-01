(() => {
  const $ = selector => document.querySelector(selector);
  const pet = $('luma-pet');
  function checkRenderer(){
    if(pet.dataset.renderer!=='poster')return;
    for(const selector of ['.panel','.turn','#send-luma','.tools','.presets','#save'])$(selector).hidden=true;
    $('#message').textContent='Luma studio needs WebGL 2. Try enabling hardware acceleration in your browser.';
  }
  const {sceneAt, presets, palette:applyPalette} = window.LumaThemes;
  const {defaults}=window.LumaLooks;
  const looks = {
    Frost:{}, Peach:{color:'#ff977c',accent:'#fff0b7',pattern:1,shape:4,ear:45,length:148},
    Moss:{color:'#8bba71',accent:'#245447',pattern:3,ear:90,height:92,shape:1,lamp:'#cdff7f'},
    Taro:{color:'#b49afc',accent:'#ff92c2',pattern:1,shape:5,material:1,lamp:'#ff77ab',eyes:119},
    Ink:{color:'#232743',accent:'#45528a',iris:'#f8fbff',shape:2,square:79,length:80,lamp:'#50d9ff'},
    Pearl:{color:'#d9d9ef',accent:'#9bcbff',material:2,shape:1,shine:145,lamp:'#aa84ff',pattern:1}
  };
  const colors = ['#ff8070','#ffbe72','#ffe687','#90d7ab','#b4d2ed','#ad96fb','#ff9abc','#f7f6ef','#242439'];
  const bodies = {
    Classic:[100,100,0,0,0], Puff:[115,86,0,0,0], Bean:[81,111,6,0,0],
    Cube:[98,94,-6,100,0], Pear:[94,106,32,0,0], Kitty:[106,94,-6,0,100]
  };
  const bodyKeys = ['width','height','taper','square','ear'];
  // Keep stored material IDs and thumbnail filenames stable.
  const finishes={Plush:0,Velvet:1,Glaze:2,Knit:4,Shag:5};
  const {eyeShapes}=pet.constructor;
  const panels = {
    Looks:[],
    Coat:[
      ['color','Base color'],['material','Finish',Object.keys(finishes)],
      ['stitch','Stitch size',55,190],['relief','Stitch depth',20,155],['fuzz','Yarn fuzz',0,200],
      ['locks','Clumping',0,150],['length','Fur length',18,210],['density','Density',35,100],
      ['frizz','Fluffiness',0,175],['thickness','Strand width',45,160],['wind','Wind',-100,100],
      ['shine','Gloss',0,180]
    ],
    Body:[['body','Silhouette',Object.keys(bodies)],['width','Width',76,116],['height','Height',76,111],
      ['taper','Taper',-30,35],['square','Squareness',0,100],['ear','Ear tufts',0,100],['paws','Feet',65,138]],
    Eyes:[['shape','Eye shape',eyeShapes.map(([name])=>name)],
      ['iris','Eye color'],['eyes','Size',60,142],['gap','Spacing',73,130],['eyeY','Height',-55,45],
      ['tilt','Tilt',-35,35],['sparkle','Catchlight',0,170]],
    Style:[['pattern','Pattern',['Solid','Dip dye','Stripes','Spots']],['accent','Second color'],
      ['blend','Pattern strength',0,100],['frequency','Repeat',40,190],['lamp','Orb color'],
      ['orb','Orb size',68,128],['power','Glow',0,180],['angle','Light angle',-180,180]],
    Scene:[],
    Moves:[]
  };
  function icon(key){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    const use=document.createElementNS(ns,'use');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    use.setAttribute('href','/folio/icons.svg#'+(key==='power'?'sun':key));
    svg.append(use);
    return svg;
  }
  function eyeIcon(index){
    const ns='http://www.w3.org/2000/svg';
    const svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','-32 -16 64 32');
    svg.setAttribute('aria-hidden','true');
    svg.classList.add('eye-pair');
    for(const x of [-17,17]){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',eyeShapes[index][1]);
      path.setAttribute('transform','translate('+x+' 0)');
      svg.append(path);
    }
    return svg;
  }
  function thumbnail(key,index){
    if(key==='shape')return eyeIcon(index);
    const image=new Image();
    image.alt='';
    image.draggable=false;
    image.src='/folio/choices/'+key+'-'+index+'.webp';
    return image;
  }
  const {items,current}=LumaLooks.read();
  const initial=items.find(item=>item.id===current) || items[0];
  let state={...(initial?.look ?? defaults)}, tab='Scene';
  const past=[], future=[];
  const equal=(a,b)=>Object.keys(defaults).filter(k=>k!=="sceneTime"&&k!=="syncTime").every(k=>a[k]===b[k]);
  function button(parent,text,action){
    const b=document.createElement('button');
    b.textContent=text;
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function pressed(b,on){b.setAttribute('aria-pressed',String(on))}
  function paint(){
    pet.appearance=state;
    pet.refresh();
    const scene=pet.scene;
    document.body.dataset.tone=scene.tone;
    if(document.body.dataset.air!==scene.air)document.body.dataset.air=scene.air;
    applyPalette(document.body,scene,state);
    window.studioLight?.(scene);
    for(const b of document.querySelectorAll('.hours button'))pressed(b,+b.dataset.minutes===scene.minutes);
    $('#undo').disabled=!past.length;
    $('#redo').disabled=!future.length;
    for(const b of document.querySelectorAll('.presets button')) pressed(b,equal(state,{...defaults,...looks[b.title]}));
  }
  function remember(){
    past.push({...state});
    if(past.length>80)past.shift();
    future.length=0;
  }
  function change(patch){
    remember();
    Object.assign(state,patch);
    render();
  }
  function travel(from,to){
    if(!from.length)return;
    to.push({...state});
    state=from.pop();
    render();
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const cleanups=[];
  function ruler(parent,output,{label,min=0,max,value,format,change,unit=1,major=10,loop=false,labels=false}){
    const track=document.createElement('div');
    track.className='ruler';
    track.tabIndex=0;
    track.setAttribute('role','slider');
    track.setAttribute('aria-label',label);
    track.setAttribute('aria-valuemin',min);
    track.setAttribute('aria-valuemax',max);
    parent.append(track);
    const pitch=labels?16:9, scale=pitch/unit;
    const bound=x=>loop?x:Math.max(min,Math.min(max,x));
    const normalize=x=>loop?((x%(max+1))+max+1)%(max+1):bound(x);
    let pos=value,last,frame,delay,drag,velocity=0,editing=false;
    const ticks=Array.from({length:53},()=>{
      const mark=document.createElement('i');
      mark.setAttribute('aria-hidden','true');
      track.append(mark);
      return mark;
    });
    function draw(x){
      const direction=x>=pos?1:-1;
      pos=bound(x);
      const next=normalize(Math.round(pos));
      ticks.forEach((mark,i)=>{
        const v=(Math.floor(pos/unit)+i-26)*unit;
        mark.hidden=v!==bound(v);
        mark.style.transform='translateX('+((v-pos)*scale)+'px)';
        const big=v%major===0;
        mark.className=big?'major':v%(major/2)===0?'mid':'';
        if(labels)mark.textContent=big?String(normalize(v)/60).padStart(2,'0'):'';
      });
      if(next===last)return;
      const text=format(next);
      track.setAttribute('aria-valuenow',next);
      track.setAttribute('aria-valuetext',text);
      const digits=Array.from(text,(char,i)=>{
        const el=output.children[i]||document.createElement('span');
        if(el.textContent!==char){
          el.textContent=char;
          if(last!==undefined&&!reduced.matches){
            el.getAnimations().forEach(a=>a.cancel());
            el.animate([{transform:'translateY('+direction*40+'%)',opacity:.45},{transform:'none',opacity:1}],{duration:125,easing:'ease-out'});
          }
        }
        return el;
      });
      output.replaceChildren(...digits);
      if(last!==undefined){
        change(next,!editing);
        editing=true;
      }
      last=next;
    }
    function stop(){
      cancelAnimationFrame(frame);
      clearTimeout(delay);
      velocity=0;
      editing=false;
    }
    function settle(speed=0){
      const start=pos,from=performance.now();
      const target=bound(Math.round(pos+Math.max(-110,Math.min(110,speed*95))/scale));
      const duration=140+Math.min(220,Math.abs(speed)*150);
      function glide(now){
        const t=Math.min(1,Math.max(0,(now-from)/duration));
        draw(target+(start-target)*(1-t)**3);
        if(t<1)frame=requestAnimationFrame(glide);
        else stop();
      }
      if(reduced.matches){draw(Math.round(pos));stop()}
      else frame=requestAnimationFrame(glide);
    }
    track.onpointerdown=e=>{
      if(e.button!==0||drag)return;
      stop();
      track.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,start:e.clientX,time:e.timeStamp,moved:false};
    };
    track.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      if(!drag.moved&&Math.abs(e.clientX-drag.start)<3)return;
      drag.moved=true;
      const dx=drag.x-e.clientX;
      velocity=.4*velocity+.6*dx/Math.max(8,e.timeStamp-drag.time);
      drag.x=e.clientX;
      drag.time=e.timeStamp;
      draw(pos+dx/scale);
    };
    track.onpointerup=track.onpointercancel=track.onlostpointercapture=e=>{
      if(drag?.id!==e.pointerId)return;
      const released=e.type==='pointerup';
      if(released&&!drag.moved){
        const box=track.getBoundingClientRect();
        draw(pos+(e.clientX-box.left-box.width/2)/scale);
      }
      settle(released&&e.timeStamp-drag.time<80?velocity:0);
      drag=null;
    };
    track.addEventListener('wheel',e=>{
      const delta=e.shiftKey&& !e.deltaX?e.deltaY:e.deltaX;
      if(drag||e.ctrlKey||!delta||(!e.shiftKey&&Math.abs(delta)<Math.abs(e.deltaY)))return;
      e.preventDefault();
      cancelAnimationFrame(frame);
      clearTimeout(delay);
      draw(pos+delta*(e.deltaMode?pitch:1)/scale);
      delay=setTimeout(()=>settle(),100);
    },{passive:false});
    track.onkeydown=e=>{
      const moves={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:major,PageDown:-major,Home:min-last,End:max-last};
      if(!(e.key in moves)||drag)return;
      e.preventDefault();
      stop();
      draw(Math.round(pos)+moves[e.key]);
      stop();
    };
    draw(value);
    return {destroy(){drag=null;stop()},set(x){stop();drag=null;last=undefined;draw(x)}};
  }

  const clockText=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');
  let timeDial;
  function scenePanel(root){
    root.innerHTML=`<div class="day">
      <div>Time of day<span class="theme-preview" title="Scene palette" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
      <output></output>
    </div>
    <div class="hours" role="group" aria-label="Time presets"></div>
    <label class="sync">Sync with local time<input type="checkbox" role="switch"></label>`;
    const sync=root.querySelector('input');
    sync.checked=state.syncTime;
    sync.onchange=()=>{
      remember();
      state.sceneTime=pet.scene.minutes;
      state.syncTime=sync.checked;
      paint();
      timeDial.set(pet.scene.minutes);
    };
    timeDial=ruler($('.day'),$('.day output'),{
      label:'Time of day',value:pet.scene.minutes,max:1439,loop:true,unit:15,major:60,labels:true,format:clockText,
      change(minutes,first){
        if(first)remember();
        state.syncTime=sync.checked=false;
        state.sceneTime=minutes;
        paint();
      }
    });
    cleanups.push(()=>{timeDial.destroy();timeDial=null});
    for(const {minutes,name} of presets){
      const b=button($('.hours'),name,()=>{
        remember();
        state.syncTime=sync.checked=false;
        state.sceneTime=minutes;
        timeDial.set(minutes);
        paint();
      });
      const sky=sceneAt(minutes);
      b.style.setProperty('--sky','linear-gradient(165deg,'+sky.edge+','+sky.center+' 75%,'+sky.floor+')');
      b.style.setProperty('--sun',sky.tone==='dark'?'#fff4cc':'#fffdf3');
      b.dataset.minutes=minutes;
      const time=document.createElement('small');
      time.textContent=clockText(minutes);
      b.append(time);
    }
    paint();
  }
  pet.addEventListener('clocktick',()=>{
    paint();
    timeDial?.set(pet.scene.minutes);
  });
  const turn=document.createElement('div');
  turn.className='turn';
  turn.innerHTML='<output></output>';
  $('.stage').append(turn);
  const rotation=ruler(turn,turn.firstChild,{
    label:'Rotate Luma',max:359,value:0,unit:5,major:45,loop:true,format:n=>n+'°',
    change:n=>{pet.rotation=n;pet.refresh()}
  });
  // Scene-tinted motion cues sit on top of the transparent pose renders.
  const moveArt={
    dance:'<path d="M13 28V13l11-3v13" stroke-width="2"/><g fill="currentColor" stroke="none"><ellipse cx="10" cy="28" rx="4" ry="3.3"/><ellipse cx="21" cy="24" rx="4" ry="3.3"/></g><path d="M94 34V21q1 4 5 5"/><ellipse fill="currentColor" cx="92" cy="34" rx="2.5" ry="2"/>',
    circle:'<path d="M82 19q14 4 20 17m-9-3 9 3 1-9M30 93Q16 89 10 76m9 3-9-3-1 9"/>',
    spin:'<path d="M16 53C-4 64 10 78 53 77s66-16 43-26M94 58l2-7 7-1"/>',
    jump:'<path d="M15 76V58m-6 9v-7m88 13V55m6 10v-8"/><ellipse cx="56" cy="101" rx="21" ry="2.4" stroke="none" fill="currentColor" opacity=".23"/>',
    toss:'<path stroke-dasharray="1 5" d="M89 59q11-6 8-14"/><path d="m82 18-1-6m7 7 4-6m0 11 6-2"/>',
    roll:'<path d="M15 48q-11 10-3 27m86 0q9-11 1-23m-7 16 6 7 7-7"/>',
    float:'<path d="M13 19q0 7-7 8 7 0 7 7 1-7 7-7-6-1-7-8ZM98 40q0 6-6 7 6 0 6 7 1-7 6-7-5-1-6-7ZM87 15v8m-4-4h8"/>'
  };
  function movesPanel(root){
    root.innerHTML=`<div class="move-bar">
      <span>Animations</span>
      <label class="sync">Loop<input type="checkbox" role="switch"></label>
    </div>
    <div class="moves" role="group" aria-label="Animations"></div>`;
    const loop=root.querySelector('input'),grid=root.querySelector('.moves');
    loop.checked=!!pet.loopMoves;
    loop.onchange=()=>{pet.loopMoves=loop.checked};
    for(const [kind,art] of Object.entries(moveArt)){
      const b=button(grid,'',()=>pet.playMove(pet.currentMove===kind?null:kind));
      b.dataset.move=kind;
      const pose=document.createElement('span');
      pose.className='move-art';
      pose.innerHTML='<svg viewBox="0 0 112 112" aria-hidden="true">'+art+'</svg>';
      pose.prepend(thumbnail('move',kind));
      const label=document.createElement('span');
      label.className='move-name';
      label.textContent=kind==='circle'?'Circle dance':kind[0].toUpperCase()+kind.slice(1);
      b.append(pose,label,document.createElement('i'));
    }
    let progress;
    function sync(){
      progress?.cancel();
      for(const b of grid.children){
        const active=b.dataset.move===pet.currentMove;
        pressed(b,active);
        b.title=(active?'Stop ':'Play ')+b.textContent;
      }
    }
    function play(e){
      if(reduced.matches)return;
      progress?.cancel();
      const bar=grid.querySelector('[aria-pressed=true] i');
      progress=bar.animate([{scale:'0 1'},{scale:'1 1'}],{duration:e.detail,fill:'forwards'});
    }
    function escape(e){
      if(e.key==='Escape')pet.playMove(null);
    }
    pet.addEventListener('movechange',sync);
    pet.addEventListener('movestart',play);
    document.addEventListener('keydown',escape);
    sync();
    cleanups.push(()=>{
      pet.removeEventListener('movechange',sync);
      pet.removeEventListener('movestart',play);
      document.removeEventListener('keydown',escape);
      pet.playMove(null);
    });
  }
  // Hue runs clockwise from red. Distance from the centre sets saturation.
  function fromHex(hex){
    const [r,g,b]=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
    const v=Math.max(r,g,b), d=v-Math.min(r,g,b);
    const sector=!d?0:v===r?(g-b)/d:v===g?2+(b-r)/d:4+(r-g)/d;
    return {h:(sector*60+360)%360,s:v?d/v:0,v};
  }
  function toHex({h,s,v}){
    const channel=n=>{
      const k=(n+h/60)%6;
      const value=v*(1-s*Math.max(0,Math.min(k,4-k,1)));
      return Math.round(value*255).toString(16).padStart(2,'0');
    };
    return '#'+channel(5)+channel(3)+channel(1);
  }
  function palette(root,key,label,tool){
    root.classList.add('color-editor');
    root.innerHTML=`<div class="row"><span></span><label class="hex"><i></i><input type="text" aria-label="Hex color" maxlength="7" spellcheck="false" autocomplete="off"></label></div>
      <div class="palette">
        <div class="wheel" role="group" aria-label="Color wheel"><i></i>
          <input type="range" aria-label="Hue" max="359">
          <input type="range" aria-label="Saturation" max="100">
        </div>
        <input class="brightness" type="range" aria-label="Brightness" min="0" max="100">
      </div>
      <div class="swatches"></div>`;
    root.querySelector('.row span').textContent=label;
    const wheel=root.querySelector('.wheel'), handle=wheel.querySelector('i');
    const [hex,hue,saturation,brightness]=root.querySelectorAll('input');
    const swatches=root.querySelector('.swatches');
    let hsv=fromHex(state[key]), editing=false;
    function update(){
      const {h,s,v}=hsv, angle=h*Math.PI/180;
      hue.value=Math.round(h)%360;
      saturation.value=Math.round(s*100);
      brightness.value=Math.round(v*100);
      brightness.style.setProperty('--bright',toHex({...hsv,v:1}));
      handle.style.left=(50+50*s*Math.sin(angle))+'%';
      handle.style.top=(50-50*s*Math.cos(angle))+'%';
      hex.value=state[key];
      tool.style.setProperty('--sample',state[key]);
      root.style.setProperty('--sample',state[key]);
      for(const b of swatches.children)pressed(b,b.title===state[key]);
    }
    function apply(next){
      hsv=next;
      const color=toHex(hsv);
      if(color!==state[key]){
        if(!editing)remember();
        editing=true;
        state[key]=color;
        paint();
      }
      update();
    }
    function select(color){
      editing=false;
      apply(fromHex(color));
      editing=false;
    }
    for(const color of colors){
      const b=button(swatches,'',()=>select(color));
      b.title=color;
      b.setAttribute('aria-label',label+' '+color);
      b.style.background=color;
    }
    hex.onchange=()=>{
      let value=hex.value.trim().replace(/^#/,'');
      if(/^[a-f0-9]{3}$/i.test(value))value=[...value].map(x=>x+x).join('');
      if(/^[a-f0-9]{6}$/i.test(value))select('#'+value);
      else update();
    };
    hex.onfocus=()=>hex.select();
    hex.onkeydown=e=>{
      if(e.key==='Escape')update();
      if(e.key==='Escape'||e.key==='Enter')hex.blur();
    };
    for(const [input,part,scale] of [[hue,'h',1],[saturation,'s',100],[brightness,'v',100]]){
      input.oninput=()=>apply({...hsv,[part]:input.valueAsNumber/scale});
      input.onchange=input.onblur=()=>{editing=false};
    }
    function pick(e){
      const rect=wheel.getBoundingClientRect();
      const x=2*(e.clientX-rect.left)/rect.width-1, y=2*(e.clientY-rect.top)/rect.height-1;
      const h=(Math.atan2(x,-y)*180/Math.PI+360)%360;
      apply({h,s:Math.min(1,Math.hypot(x,y)),v:hsv.v});
    }
    wheel.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      wheel.setPointerCapture(e.pointerId);
      editing=false;
      pick(e);
    };
    wheel.onpointermove=e=>{if(wheel.hasPointerCapture(e.pointerId))pick(e)};
    wheel.onlostpointercapture=()=>{editing=false};
    update();
  }

  const selected={};
  const shortNames={color:'Color',length:'Length',frizz:'Fluff',thickness:'Strands',locks:'Clumps',
    stitch:'Stitches',relief:'Depth',fuzz:'Fuzz',body:'Shape',square:'Corners',ear:'Ears',
    iris:'Color',shape:'Shape',sparkle:'Glint',blend:'Strength',accent:'Accent',lamp:'Orb tint',orb:'Orb size',angle:'Light'};
  function available([key]){
    if(['stitch','relief','fuzz'].includes(key))return state.material===4;
    if(['locks','length','density','frizz','thickness','wind'].includes(key))return ![2,3,4].includes(state.material);
    if(['blend','accent'].includes(key))return !!state.pattern;
    if(key==='frequency')return state.pattern>=2;
    return true;
  }
  // Keep one glass pill. Reparenting lets the selected button size it, even
  // when the font loads or the tabs switch to equal widths on mobile.
  const tabPill=document.createElement('span');
  tabPill.className='tab-pill';
  let hop;
  reduced.addEventListener('change',()=>hop?.cancel());
  function moveTabPill(target){
    if(tabPill.parentElement===target)return;
    // Read the current frame before cancelling a hop interrupted by another tap.
    const from=tabPill.isConnected && !reduced.matches && tabPill.getBoundingClientRect();
    hop?.cancel();
    target.append(tabPill);
    if(!from || !from.width)return;
    const to=target.getBoundingClientRect();
    const dx=from.left-to.left+(from.width-to.width)/2;
    const dy=from.top-to.top+(from.height-to.height)/2;
    const distance=Math.min(1,Math.abs(dx)/300);
    const start=dx/to.width*100;
    const width=from.width/to.width;
    hop=tabPill.animate([
      {transform:`translate(${start}%,${dy}px) scale(${width},${from.height/to.height})`,easing:'cubic-bezier(.32,0,.64,.62)'},
      {offset:.36,transform:`translate(${start*.45}%,${-3-2*distance}px) scale(${(1+width)/2+.08+.1*distance},.94)`,easing:'cubic-bezier(.24,.42,.44,1)'},
      {offset:.76,transform:`translateX(${-Math.sign(dx)*1.5}px) scale(.97,1.025)`,easing:'ease-out'},
      {transform:'none'}
    ],290+90*distance);
  }
  function render(){
    cleanups.splice(0).forEach(fn=>fn());
    paint();
    for(const b of $('#tabs').children){
      const active=b.textContent===tab;
      pressed(b,active);
      if(active)moveTabPill(b);
    }
    const root=$('#controls');
    root.replaceChildren();
    $('.presets').hidden=tab!=='Looks';
    root.hidden=tab==='Looks';
    if(tab==='Looks')return;
    if(tab==='Scene')return scenePanel(root);
    if(tab==='Moves')return movesPanel(root);
    const items=panels[tab].filter(available);
    const active=items.find(([k])=>k===selected[tab])||items[0];
    const strip=document.createElement('div');
    strip.className='instruments';
    strip.setAttribute('role','group');
    strip.setAttribute('aria-label',tab+' tools');
    const group=document.createElement('div');
    group.className='group';
    root.append(strip,group);
    for(const [key,title,opts] of items){
      const b=button(strip,shortNames[key]||title,()=>{
        selected[tab]=key;
        render();
        $('#controls .instruments [aria-pressed=true]').focus({preventScroll:true});
      });
      b.title=title;
      b.setAttribute('aria-label',title);
      pressed(b,key===active[0]);
      const badge=document.createElement('span');
      if(Array.isArray(opts)){
        const index=key==='body'?Math.max(0,Object.values(bodies).findIndex(v=>bodyKeys.every((f,j)=>state[f]===v[j]))):state[key];
        badge.append(thumbnail(key,index));
      }else if(opts===undefined){
        badge.className='sample';
        b.style.setProperty('--sample',state[key]);
      }else badge.append(icon(key));
      b.prepend(badge);
    }
    const tool=strip.querySelector('[aria-pressed=true]');
    strip.scrollLeft=tool.offsetLeft+(tool.offsetWidth-strip.clientWidth)/2;
    const [k,title,options,high]=active;
    const label=k==='color'&&state.material===4?'Yarn color':title;
    if(options===undefined)return palette(group,k,label,tool);
    const row=document.createElement('div');
    row.className='row';
    row.textContent=label;
    group.append(row);
    if(Array.isArray(options)){
      const choices=document.createElement('div');
      choices.className='choices '+k;
      choices.setAttribute('role','group');
      choices.setAttribute('aria-label',label);
      group.append(choices);
      options.forEach((name,index)=>{
        const i=k==='material'?finishes[name]:index;
        const body=k==='body';
        const b=button(choices,name,()=>{
          change(body?Object.fromEntries(bodyKeys.map((field,j)=>[field,bodies[name][j]])):{[k]:i});
          $('#controls .choices').children[index].focus({preventScroll:true});
        });
        b.prepend(thumbnail(k,i));
        pressed(b,body?bodyKeys.every((field,j)=>state[field]===bodies[name][j]):state[k]===i);
      });
      const picked=choices.querySelector('[aria-pressed=true]');
      if(picked)choices.scrollLeft=picked.offsetLeft+(picked.offsetWidth-choices.clientWidth)/2;
      return;
    }
    group.classList.add('slider');
    const output=document.createElement('output');
    row.append(output);
    const suffix=['tilt','angle'].includes(k)?'°':'%';
    const dial=ruler(group,output,{
      label,min:options,max:high,value:state[k],format:v=>v+suffix,
      change(v,first){
        if(first)remember();
        state[k]=v;
        paint();
      }
    });
    cleanups.push(dial.destroy);
  }
  for(const name of Object.keys(panels))button($('#tabs'),name,()=>{
    if(tab===name)return;
    tab=name;
    render();
  });
  for(const [name,patch] of Object.entries(looks)){
    const b=button($('.presets'),name,()=>change({...defaults,...patch,sceneTime:state.sceneTime,syncTime:state.syncTime}));
    b.title=name;
    b.prepend(thumbnail('look',name.toLowerCase()));
  }
  $('#undo').onclick=()=>travel(past,future);
  $('#redo').onclick=()=>travel(future,past);
  $('#reset').onclick=()=>{rotation.set(0);pet.rotation=0;change(defaults)};
  $('#shuffle').onclick=()=>{
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const next={...defaults,sceneTime:state.sceneTime,syncTime:state.syncTime};
    for(const [k,,min,max] of Object.values(panels).flat()){
      if(max!==undefined)next[k]=Math.round(min+Math.random()*(max-min));
    }
    Object.assign(next,{color:pick(colors),accent:pick(colors),lamp:pick(colors.slice(0,-1)),
      pattern:pick([0,1,2,3]),shape:Math.floor(Math.random()*eyeShapes.length),material:pick([0,0,1,2,4,4,5,5]),
      power:100, density:95, sparkle:100,iris:next.color==='#242439'?'#ffffff':'#181527'});
    change(next);pet.boop();
  };
  const ready=$('#ready'), nickname=$('#nickname');
  let savedLook;
  nickname.value=initial?.name || '';
  function saveName(){
    if(savedLook)LumaLooks.rename(savedLook.id,nickname.value);
  }
  nickname.oninput=saveName;
  $('#suggest').onclick=()=>{
    const names=['Mochi','Taro','Bubbles','Peach','Miso','Pip','Clover','Marshmallow','Nimbus','Kiwi','Tofu','Maple'];
    const choices=names.filter(n=>n!==nickname.value);
    nickname.value=choices[Math.floor(Math.random()*choices.length)];
    saveName();
  };
  $('#save').onclick=()=>{
    pet.playMove(null);
    savedLook=LumaLooks.save(state);
    nickname.value=savedLook?.name || '';
    $('#saved-status').textContent=savedLook?'Saved to your collection':'Couldn’t save on this device. You can still share Luma.';
    ready.classList.toggle('unsaved',!savedLook);
    ready.style.setProperty('--coat',state.color);
    $('#saved-pet').src=pet.snapshot(0);
    ready.showModal();
  };
  $('#close-ready').onclick=()=>ready.close();
  $('#share-saved').onclick=()=>LumaShare.open(pet,true,nickname.value);
  $('#send-luma').onclick=()=>{
    pet.playMove(null);
    const id=LumaLooks.idFor(state);
    const match=LumaLooks.read().items.find(item=>item.id===id);
    LumaShare.open(pet,true,match?.name);
  };
  $('#download').onclick=()=>{
    const a=document.createElement('a');
    a.download='luma.png';a.href=pet.snapshot();a.click();
  };
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.target.matches?.('input[type=text]'))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();if(e.shiftKey)travel(future,past);else travel(past,future);
    }
  });
  render();
  checkRenderer();
  new MutationObserver(checkRenderer).observe(pet,{attributes:true,attributeFilter:['data-renderer']});
})();
