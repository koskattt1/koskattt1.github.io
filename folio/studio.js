(() => {
  const $ = selector => document.querySelector(selector);
  const pet = $('luma-pet');
  const effects=window.studioEffects;
  const sound = window.studioSound || (()=>{});
  function checkRenderer(){
    if(pet.dataset.renderer!=='poster')return;
    for(const selector of ['.panel','.stage-footer','#send-luma','.turn','.motion-menu','#details','#save','#preview-moves','#modifier','.tools','#more-tools'])$(selector).hidden=true;
    $('#message').textContent='Luma studio needs WebGL 2. Try enabling hardware acceleration in your browser.';
  }
  const {sceneAt, presets, palette:applyPalette} = window.LumaThemes;
  const {defaults}=window.LumaLooks;
  const looks = {
    Frost:{}, Peach:{color:'#ff977c',accent:'#fff0b7',pattern:1,shape:4,ear:45,length:148},
    Moss:{color:'#8bba71',accent:'#245447',pattern:3,ear:90,height:92,shape:1,lamp:'#cdff7f'},
    Taro:{color:'#b49afc',accent:'#ff92c2',pattern:1,shape:5,material:1,lamp:'#ff77ab',eyes:119},
    Ink:{color:'#232743',accent:'#45528a',iris:'#f8fbff',shape:2,square:79,length:80,lamp:'#50d9ff'},
    Pearl:{color:'#d9d9ef',accent:'#9bcbff',material:2,shape:1,shine:145,lamp:'#aa84ff',pattern:1},
    Panther:{color:'#25263d',accent:'#080713',pattern:4,blend:86,frequency:112,ear:100,width:102,
      height:96,taper:-6,paws:114,length:74,shine:125,shape:1,eyes:120,gap:117,iris:'#ffc456',lamp:'#5aeed4',power:83},
    Lion:{color:'#ffbf53',accent:'#b34416',pattern:5,blend:100,ear:100,width:103,height:96,taper:-8,
      paws:119,length:146,locks:122,frizz:58,shape:1,eyes:106,gap:109,iris:'#2c1412',lamp:'#ff9226',power:88}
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

  const parts={
    Body:{
      art:'body',choices:Object.entries(bodies).map(([name,dims])=>[name,Object.fromEntries(bodyKeys.map((key,i)=>[key,dims[i]]))]),
      fields:[['width','Width',76,116],['height','Height',76,111],['taper','Taper',-30,35],
        ['square','Squareness',0,100],['ear','Ear tufts',0,100],['paws','Feet',65,138]]
    },
    Coat:{
      art:'material',choices:Object.entries(finishes).map(([name,material])=>[name,{material}]),
      fields:[['color','Coat color'],['stitch','Stitch size',55,190],['relief','Stitch depth',20,155],['fuzz','Yarn fuzz',0,200],
        ['locks','Clumping',0,150],['length','Fur length',18,210],['density','Density',35,100],
        ['frizz','Fluffiness',0,175],['thickness','Strand width',45,160],['wind','Wind',-100,100],['shine','Gloss',0,180]]
    },
    Eyes:{
      art:'shape',choices:eyeShapes.map(([name],shape)=>[name,{shape}]),
      fields:[['iris','Eye color'],['eyes','Size',60,142],['gap','Spacing',73,130],['eyeY','Height',-55,45],
        ['tilt','Tilt',-35,35],['sparkle','Catchlight',0,170]]
    },
    Pattern:{
      art:'pattern',choices:['Solid','Dip dye','Stripes','Spots','Panther','Lion'].map((name,pattern)=>[name,{pattern}]),
      fields:[['accent','Second color'],['blend','Strength',0,100],['frequency','Repeat',40,190]]
    },
    Orb:{
      choices:[['Honey','#ffb453'],['Blush','#ff80ae'],['Mint','#8cf5c3'],['Sky','#6fcbff'],['Lilac','#bc96ff'],['Moon','#f1f5ff']].map(([name,lamp])=>[name,{lamp}]),
      fields:[['lamp','Orb color'],['orb','Size',68,128],['power','Glow',0,180],['angle','Light angle',-180,180]]
    },
    Scene:{
      choices:presets.map(({name,minutes})=>[name,{sceneTime:minutes,syncTime:false}]),
      fields:[['sceneTime','Time of day',0,1439]]
    }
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
  function button(parent,text,action){
    const b=document.createElement('button');
    b.textContent=text;
    b.onclick=action;
    parent.append(b);
    return b;
  }
  function pressed(b,on){b.setAttribute('aria-pressed',String(on))}

  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const phone=matchMedia('(max-width:780px), (max-width:960px) and (max-height:500px) and (pointer:coarse)');
  const updates=[];
  let past=[],future=[],session=null;
  function currentLook(){
    const {items,current}=LumaLooks.read();
    return items.find(item=>item.id===current)||items[0]||{id:'Frost',look:defaults};
  }
  const initial=currentLook();
  let editing=false,tab='Body',tool='looks',field='presets';
  let drafts=new Map();
  let model=design(initial.id,initial.look);
  let state={...model.base};

  function closest(part,look){
    const {choices}=parts[part];
    const score=([,patch])=>Object.entries(patch).reduce((sum,[key,target])=>{
      if(key==='lamp')return sum+colorDistance(target,look.lamp);
      if(key==='sceneTime'){
        const d=Math.abs(look.sceneTime-target);
        return sum+Math.min(d,1440-d);
      }
      return sum+Math.abs(look[key]-target);
    },0);
    const distances=choices.map(score);
    return distances.indexOf(Math.min(...distances));
  }
  function colorDistance(a,b){
    return [1,3,5].reduce((sum,i)=>sum+(parseInt(a.slice(i,i+2),16)-parseInt(b.slice(i,i+2),16))**2,0);
  }
  function design(source,base){
    const start=Object.fromEntries(Object.keys(parts).map(key=>[key,closest(key,base)]));
    return {source,base:{...base},start,picks:{...start},edits:{}};
  }
  // Each preset owns its changes. Only the active patch for each part is
  // flattened into the look that the renderer and the collection understand.
  function reference(part,index){
    const {fields,choices}=parts[part];
    const patch=choices[index][1];
    const values={...patch};
    const original=index===model.start[part];
    for(const [key] of fields){
      values[key]=key in patch?patch[key]:defaults[key];
      if((key==='color'||key==='iris'||key==='accent')&&!(key in patch))values[key]=model.base[key];
    }
    if(original)for(const key in values)values[key]=model.base[key];
    return values;
  }
  function token(part=tab,index=model.picks[part]){return part+'-'+index}
  function paint(from){
    state={...model.base};
    for(const [part,index] of Object.entries(model.picks)){
      Object.assign(state,reference(part,index),model.edits[token(part,index)]);
    }
    showColors(from);
    const scene=pet.scene;
    document.body.dataset.tone=scene.tone;
    if(document.body.dataset.air!==scene.air)document.body.dataset.air=scene.air;

    window.studioLight?.(scene);
    $('#undo').disabled=!past.length;
    $('#redo').disabled=!future.length;
    for(const update of updates)update();
  }
  function modified(){
    return Object.keys(model.edits).length>0||Object.keys(model.picks).some(key=>model.picks[key]!==model.start[key]);
  }
  // Inactive drafts are immutable. Keep undo snapshots small while comparing looks.
  function snapshot(){return {model:structuredClone(model),drafts:new Map(drafts)}}
  function remember(){
    pushHistory(snapshot());
  }
  function pushHistory(entry){
    past.push(entry);
    if(past.length>80)past.shift();
    future.length=0;
  }
  function edit(patch,first=true){
    if(first)remember();
    changePart(tab,patch);
    paint();
  }
  function changePart(part,patch){
    const base=reference(part,model.picks[part]);
    const keyForPart=token(part);
    const changes=model.edits[keyForPart]??={};
    for(const [key,value] of Object.entries(patch)){
      if(value===base[key])delete changes[key];
      else changes[key]=value;
    }
    if(!Object.keys(changes).length)delete model.edits[keyForPart];
  }
  function travel(from,to){
    if(!from.length)return;
    sound('tick');
    to.push(snapshot());
    ({model,drafts}=from.pop());
    render();
  }
  // Time scrubber adapted from Bencho (MIT, see bencho-license.txt).
  // Keep each column mounted so only the digits that change roll.
  function clockDisplay(output){
    const columns=Array.from('00:00',char=>{
      if(char===':'){output.append(':');return null}
      const cell=document.createElement('span'),strip=document.createElement('span');
      for(const digit of '0123456789'){
        const line=document.createElement('span');
        line.textContent=digit;
        strip.append(line);
      }
      cell.append(strip);
      output.append(cell);
      return strip;
    });
    return text=>columns.forEach((strip,i)=>{
      if(!strip||strip.dataset.digit===text[i])return;
      if(strip.dataset.digit&&!reduced.matches){
        strip.getAnimations().find(a=>a.id==='roll-blur')?.cancel();
        strip.animate([{filter:'blur(1.6px)'},{filter:'none'}],{id:'roll-blur',duration:220,easing:'ease-out'});
      }
      strip.dataset.digit=text[i];
      strip.style.transform='translateY('+(-Number(text[i])*1.5)+'em)';
    });
  }
  function ruler(parent,output,{label,max,value,format,change,unit,major,step=1,model,clock=false}){
    const display=clock?clockDisplay(output):null;
    const track=document.createElement('div');
    track.className='ruler';
    track.tabIndex=0;
    track.setAttribute('role','slider');
    track.setAttribute('aria-label',label);
    track.setAttribute('aria-valuemin',0);
    track.setAttribute('aria-valuemax',max);
    parent.append(track);
    const normalize=x=>((x%(max+1))+max+1)%(max+1);
    // Keep the neighbouring hours visible even in the narrow mobile sidebar.
    const span=168;
    const perPixel=()=>clock?span/track.clientWidth:unit/9;
    let pos=value,last,frame,delay,drag,landing,velocity=0,editing=false;
    const ticks=Array.from({length:clock?37:53},()=>{
      const mark=document.createElement('i');
      mark.setAttribute('aria-hidden','true');
      track.append(mark);
      return mark;
    });
    function draw(x,draggingRuler=false){
      const direction=x>=pos?1:-1;
      const previous=Math.round(pos);
      pos=x;
      const rounded=Math.round(pos);
      if(draggingRuler){
        // Count marks in (from, to] along the direction of travel, before
        // wrapping at midnight or 360°. A frame can cross several marks.
        const interval=clock?step:unit;
        const marks=Math.floor(direction*rounded/interval)-Math.floor(direction*previous/interval);
        if(marks>0)sound(clock?'tick':'detent',marks);
      }
      const next=normalize(rounded);
      ticks.forEach((mark,i)=>{
        const v=(Math.floor(pos/unit)+i-Math.floor(ticks.length/2))*unit;
        const big=v%major===0;
        mark.className=big?'major':v%(clock?step:major/2)===0?'mid':'';
        if(clock){
          const offset=(v-pos)/span;
          const strength=Math.max(0,1-4*offset*offset);
          mark.style.left=(50+100*offset)+'%';
          mark.style.opacity=.18+.82*strength;
          mark.style.setProperty('--height-factor',.55+.45*strength);
          const hour=big?String(normalize(v)/60).padStart(2,'0'):'';
          if(mark.textContent!==hour)mark.textContent=hour;
        }else mark.style.transform='translateX('+((v-pos)*9/unit)+'px)';
      });
      if(next===last)return;
      const text=format(next);
      track.setAttribute('aria-valuenow',next);
      track.setAttribute('aria-valuetext',text);
      if(clock)display(text);
      else output.replaceChildren(...Array.from(text,(char,i)=>{
        const el=output.children[i]||document.createElement('span');
        if(el.textContent!==char){
          el.textContent=char;
          if(last!==undefined&&!reduced.matches){
            el.getAnimations().forEach(a=>a.cancel());
            el.animate([{transform:'translateY('+direction*40+'%)',opacity:.45},{transform:'none',opacity:1}],{duration:125,easing:'ease-out'});
          }
        }
        return el;
      }));
      const changed=last!==undefined;
      last=next;
      if(changed){
        change(next,!editing);
        editing=true;
      }
    }
    function stop(){
      cancelAnimationFrame(frame);
      clearTimeout(delay);
      landing=undefined;
      velocity=0;
      editing=false;
    }
    // Bencho's spring handles both the throw and snap. Velocity is measured
    // in minutes per 60 Hz frame, independent of the display's refresh rate.
    function settleTime(x,speed){
      let v=Math.max(-14,Math.min(14,speed*perPixel()*16.67));
      const target=Math.round((x+(reduced.matches?0:v*21))/step)*step;
      if(reduced.matches||pos===target){draw(target);stop();return}
      landing=target;
      v*=.6;
      let previous;
      function tick(now){
        const dt=previous===undefined?1:Math.min(2.5,(now-previous)/16.67);
        previous=now;
        v+=((target-pos)*.022-v*.26)*dt;
        const next=pos+v*dt;
        if(Math.abs(target-next)<.01&&Math.abs(v)<.01){draw(target);stop();return}
        draw(next,true);
        frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    function settle(speed=0,draggingRuler=false){
      if(clock)return settleTime(pos,speed);
      const start=pos,from=performance.now();
      const target=Math.round(pos+Math.max(-110,Math.min(110,speed*95))*perPixel());
      const duration=140+Math.min(220,Math.abs(speed)*150);
      function glide(now){
        const t=Math.min(1,Math.max(0,(now-from)/duration));
        draw(target+(start-target)*(1-t)**3,draggingRuler);
        if(t<1)frame=requestAnimationFrame(glide);
        else stop();
      }
      if(reduced.matches){draw(Math.round(pos));stop()}
      else frame=requestAnimationFrame(glide);
    }
    // The model follows the hand. The ruler moves under a stationary marker.
    let turned=false;
    for(const surface of model?[track,model]:[track]){
      const direct=surface===model;
      surface.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0||drag)return;
        stop();
        turned=false;
        surface.setPointerCapture(e.pointerId);
        const delta=direct?180/Math.max(180,surface.clientWidth):-perPixel();
        drag={id:e.pointerId,x:e.clientX,start:e.clientX,time:e.timeStamp,moved:false,delta};
      };
      surface.onpointermove=e=>{
        if(drag?.id!==e.pointerId)return;
        if(!drag.moved&&Math.abs(e.clientX-drag.start)<(direct?5:3))return;
        drag.moved=true;
        const dx=e.clientX-drag.x;
        velocity=.4*velocity-.6*dx/Math.max(8,e.timeStamp-drag.time);
        drag.x=e.clientX;
        drag.time=e.timeStamp;
        draw(pos+dx*drag.delta,!direct);
      };
      surface.onpointerup=surface.onpointercancel=surface.onlostpointercapture=e=>{
        if(drag?.id!==e.pointerId)return;
        const released=e.type==='pointerup';
        if(direct){
          turned=drag.moved;
          draw(Math.round(pos));
        }else if(released&&!drag.moved){
          const box=track.getBoundingClientRect();
          const target=pos+(e.clientX-box.left-box.width/2)*perPixel();
          if(clock)settleTime(target,0);
          else {draw(target);settle()}
        }else if(drag.moved)settle(released&&e.timeStamp-drag.time<80?velocity:0,released);
        drag=null;
      };
      surface.addEventListener('wheel',e=>{
        if(drag||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
        const {deltaMode,deltaX,deltaY}=e;
        const vertical=Math.abs(deltaY)>Math.abs(deltaX);
        let delta;
        if(direct){
          // One line turns one tick, one page turns one major tick.
          const amount=deltaMode===2?major:deltaMode===1?unit:.18;
          delta=(vertical?deltaY:deltaX)*amount;
        }else{
          if(vertical&&!e.shiftKey)return;
          delta=(deltaX||deltaY)*(deltaMode?unit:perPixel());
        }
        if(!delta)return;
        e.preventDefault();
        cancelAnimationFrame(frame);
        clearTimeout(delay);
        landing=undefined;
        draw(pos+delta);
        delay=setTimeout(()=>settle(),100);
      },{passive:false});
    }
    // A pointer release can dispatch a click even after a full spin.
    model?.addEventListener('click',e=>{
      if(turned&&e.detail>0)e.stopImmediatePropagation();
      turned=false;
    },true);
    track.onkeydown=e=>{
      const increment=e.shiftKey?1:step;
      const moves={ArrowRight:increment,ArrowUp:increment,ArrowLeft:-increment,ArrowDown:-increment,PageUp:major,PageDown:-major,Home:-last,End:max-last};
      if(!(e.key in moves)||drag)return;
      e.preventDefault();
      stop();
      draw(Math.round(pos)+moves[e.key]);
      stop();
    };
    draw(value);
    return {
      track,
      get value(){return last},
      finish(){
        if(landing===undefined&&!editing)return;
        draw(landing??Math.round(pos/step)*step);
        stop();
      },
      destroy(){drag=null;stop()},
      set(x){stop();drag=null;last=undefined;draw(x)}
    };
  }

  const clockText=m=>[Math.floor(m/60),m%60].map(n=>String(n).padStart(2,'0')).join(':');

  const turn=$('.turn');
  const restoreRotation=resetButton(turn,'rotation',()=>{
    rotation.set(0);pet.rotation=0;pet.refresh();restoreRotation.disabled=true;
    turn.querySelector('.ruler').focus({preventScroll:true});
  });
  restoreRotation.disabled=true;
  const rotation=ruler(turn,turn.firstChild,{
    model:pet,label:'Rotate Luma',max:359,value:0,unit:5,major:45,format:n=>n+'°',
    change:n=>{pet.rotation=n;restoreRotation.disabled=n===0;pet.refresh()}
  });
  turn.append(restoreRotation);

  // The ruler's capture listener already filters out clicks following a drag.
  pet.addEventListener('click',()=>sound('bounce'));
  pet.addEventListener('keydown',e=>{
    if(!e.repeat&&(e.key==='Enter'||e.key===' '))sound('bounce');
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
    const loop=root.querySelector('input'),grid=root.querySelector('.moves');
    loop.checked=!!pet.loopMoves;
    loop.onchange=()=>{pet.loopMoves=loop.checked;sound(loop.checked?'on':'off')};
    for(const [kind,art] of Object.entries(moveArt)){
      const b=button(grid,'',()=>{
        const stop=pet.currentMove===kind;
        sound(stop?'off':kind==='jump'?'bounce':'on');
        pet.playMove(stop?null:kind);
        if(root.matches(':popover-open'))root.hidePopover();
      });
      b.dataset.move=kind;
      const pose=document.createElement('span');
      pose.className='move-art';
      pose.innerHTML='<svg viewBox="0 0 112 112" aria-hidden="true">'+art+'</svg>';
      pose.prepend(thumbnail('move',kind));
      const label=document.createElement('span');
      label.className='move-name';
      label.textContent=kind[0].toUpperCase()+kind.slice(1);
      if(kind==='circle'){
        const suffix=document.createElement('span');
        suffix.textContent=' dance';
        label.append(suffix);
        b.setAttribute('aria-label',label.textContent);
      }
      b.append(pose,label,document.createElement('i'));
    }
    let progress;
    function sync(){
      progress?.cancel();
      $('#preview-moves').toggleAttribute('data-playing',!!pet.currentMove);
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

    pet.addEventListener('movechange',sync);
    pet.addEventListener('movestart',play);
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||document.querySelector('dialog[open]'))return;
      pet.playMove(null);
    });
    sync();
  }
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
  // A palette is one undo step, but each part still owns its individual reset.
  const colorParts={color:'Coat',accent:'Pattern',iris:'Eyes',lamp:'Orb'};
  const channels=Object.keys(colorParts);
  const palettes={
    Sorbet:['#ff947c','#fff1ba','#4c1d30','#ffcf73'],
    Tide:['#4e98bd','#93ebd7','#112948','#baf8ff'],
    Fig:['#a484df','#632d70','#261535','#ff9edf'],
    Matcha:['#a7c885','#e6efac','#26332a','#ffe295'],
    Cocoa:['#a4664c','#f1caa3','#291623','#ffad51'],
    Aurora:['#262341','#765bae','#e1ceff','#63f0d5']
  };
  const palettePanel=$('#palette-panel');
  const swatches=$('#palettes .swatches');
  const liveSample=swatches.cloneNode(true);
  $('.palette-head span').after(liveSample);
  const paletteButtons=Object.entries(palettes).map(([label,colors])=>{
    const b=button($('.palette-grid'),label,()=>recolor(colors));
    const sample=document.createElement('span');
    sample.className='swatches';
    for(const color of colors){
      const dot=document.createElement('i');
      dot.style.backgroundColor=color;
      sample.append(dot);
    }
    b.prepend(sample);
    return {b,colors};
  });
  function placePalettes(){
    const rect=$('.tools').getBoundingClientRect();
    palettePanel.style.top=Math.max(8,Math.min(rect.bottom+8,innerHeight-palettePanel.offsetHeight-12))+'px';
  }
  palettePanel.addEventListener('toggle',()=>{if(palettePanel.matches(':popover-open'))placePalettes()});
  window.addEventListener('resize',()=>{if(palettePanel.matches(':popover-open'))placePalettes()});
  $('#mix-colors').onclick=()=>{
    const hue=Math.random()*360;
    const dark=Math.random()<.3;
    const tint=(offset,s,v)=>toHex({h:(hue+offset+360)%360,s,v});
    recolor([tint(0,.34+Math.random()*.24,dark?.42:.98),tint(32,.47,dark?.84:.66),
      tint(-28,dark?.12:.55,dark?1:.18),tint(165,.54,1)]);
  };
  function recolor(colors){
    if(channels.every((key,i)=>state[key]===colors[i]))return;
    sound('pick');
    remember();
    model.palette={};
    channels.forEach((key,i)=>{
      model.palette[key]=colors[i];
      changePart(colorParts[key],{[key]:colors[i]});
    });
    paint(pet.appearance);
  }
  function blend(a,b,t){
    return '#'+[1,3,5].map(i=>{
      const start=parseInt(a.slice(i,i+2),16),end=parseInt(b.slice(i,i+2),16);
      return Math.round(start+(end-start)*t).toString(16).padStart(2,'0');
    }).join('');
  }
  let colorFrame;
  function showColors(from){
    cancelAnimationFrame(colorFrame);
    for(const {b,colors} of paletteButtons)pressed(b,channels.every((key,i)=>state[key]===colors[i]));
    // Keep the final values in state. Interrupting the tween never changes the saved look.
    const start=performance.now();
    function draw(now){
      const t=from&&!reduced.matches?Math.min(1,Math.max(0,now-start)/380):1;
      const look=t===1?state:{...state};
      channels.forEach((key,i)=>{
        if(t<1)look[key]=blend(from[key],state[key],t*t*(3-2*t));
        swatches.children[i].style.backgroundColor=liveSample.children[i].style.backgroundColor=look[key];
      });
      pet.appearance=look;
      pet.refresh();
      document.body.style.setProperty('--orb-light',look.lamp);
      applyPalette(document.body,pet.scene,look);
      colorFrame=t<1?requestAnimationFrame(draw):0;
    }
    draw(start);
  }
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


  function resetButton(parent,title,reset){
    const b=button(parent,'',()=>{sound('tick');reset()});
    b.className='restore';
    b.title='Reset '+title;
    b.setAttribute('aria-label',b.title);
    b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9A8 8 0 1 1 5 16M4.5 3.7V9H10"/></svg>';
    return b;
  }
  function slider(parent,{key,label,min,max,read,write,baseline,format,reset,dirty}){
    const row=document.createElement('div');
    row.className='adjust-row';
    row.innerHTML='<div class="adjust-label"><label></label><output></output></div>'+
      '<div class="range"><div class="track"><span class="lens"></span></div><input type="range">'+
      '<span class="readout" aria-hidden="true"><span></span><b></b></span></div>';
    parent.append(row);
    const head=row.firstChild,name=head.querySelector('label'),input=row.querySelector('input'),output=head.querySelector('output');
    const readout=input.nextElementSibling;
    readout.firstChild.textContent=label;
    input.id='range-'+key;
    name.htmlFor=input.id;
    output.setAttribute('for',input.id);
    name.textContent=label;
    if(!['h','s','v'].includes(key))name.prepend(icon(key));
    input.min=min;
    input.max=max;
    const revert=resetButton(head,label,()=>{
      if(reset)reset();else write(baseline,true);
      input.focus({preventScroll:true});
    });
    let changing=false;
    input.oninput=()=>{
      write(input.valueAsNumber,!changing);
      changing=true;
    };
    input.onchange=()=>{if(changing)sound('tick');changing=false};
    input.onblur=input.onpointercancel=()=>{changing=false};
    updates.push(()=>{
      const value=read(),text=format(value);
      if(input.valueAsNumber!==value)input.value=value;
      row.style.setProperty('--value',(value-min)/(max-min)*100+'%');
      if(output.textContent!==text)output.textContent=readout.lastChild.textContent=text;
      input.setAttribute('aria-valuetext',text);
      revert.disabled=dirty?!dirty():value===baseline;
    });
    return row;
  }
  // A single strip of quick colours. The system picker keeps the full
  // gamut and continuous preview available without a second row of sliders.
  function phoneColor(parent,key,label,baseline){
    const row=document.createElement('div');
    row.className='color-strip';
    row.innerHTML='<label><input type="color"></label><div></div>';
    const input=row.querySelector('input');
    input.setAttribute('aria-label',label);
    let dragging=false;
    input.oninput=()=>{edit({[key]:input.value},!dragging);dragging=true};
    input.onblur=input.onchange=()=>{dragging=false};
    const samples=row.lastChild;
    for(const color of colors){
      const pick=button(samples,'',()=>{
        if(state[key]===color)return;
        sound('pick');
        edit({[key]:color});
      });
      pick.style.setProperty('--sample',color);
      pick.setAttribute('aria-label',label+' '+color);
      updates.push(()=>pressed(pick,state[key]===color));
    }
    const revert=resetButton(row,label,()=>edit({[key]:baseline}));
    updates.push(()=>{
      if(input.value!==state[key])input.value=state[key];
      input.parentElement.style.setProperty('--sample',state[key]);
      revert.disabled=state[key]===baseline;
    });
    parent.append(row);
  }
  function colorEditor(parent,key,label,baseline){
    if(phone.matches)return phoneColor(parent,key,label,baseline);
    const editor=document.createElement('div');
    editor.className='color-editor';
    editor.innerHTML='<div class="adjust-label"><button class="color-toggle" aria-expanded="false"><span></span><i></i></button></div>'+
      '<div class="channels" hidden><label class="hex">Hex<input type="text" maxlength="7" spellcheck="false" autocomplete="off"></label></div>';
    parent.append(editor);
    const toggle=editor.querySelector('button'),channels=editor.lastChild,hex=editor.querySelector('input');
    toggle.firstChild.textContent=label;
    toggle.onclick=()=>{
      channels.hidden=!channels.hidden;
      sound('tick');
      toggle.setAttribute('aria-expanded',String(!channels.hidden));
      updateOverflow();
    };
    const base=fromHex(baseline);
    let hsv=fromHex(state[key]),last=state[key];
    function set(color,first=true){
      last=color;
      edit({[key]:color},first);
    }
    function revert(){
      hsv={...base};
      set(baseline);
    }
    const restore=resetButton(editor.firstChild,label,revert);
    hex.onchange=()=>{
      let value=hex.value.trim().replace(/^#/,'');
      if(/^[a-f0-9]{3}$/i.test(value))value=[...value].map(x=>x+x).join('');
      if(/^[a-f0-9]{6}$/i.test(value)){
        hsv=fromHex('#'+value);
        set('#'+value.toLowerCase());
      }
      hex.value=last;
    };
    hex.onkeydown=e=>{
      if(e.key==='Escape')hex.value=last;
      if(e.key==='Escape'||e.key==='Enter')hex.blur();
    };
    updates.push(()=>{
      if(state[key]!==last){last=state[key];hsv=fromHex(last)}
      restore.disabled=last===baseline;
      editor.style.setProperty('--sample',last);
      if(document.activeElement!==hex)hex.value=last;
      editor.style.setProperty('--hue',toHex({...hsv,v:1,s:1}));
      editor.style.setProperty('--bright',toHex({...hsv,v:1}));
    });
    for(const [part,title,scale,max] of [['h','Hue',1,360],['s','Saturation',100,100],['v','Brightness',100,100]]){
      const row=slider(channels,{
        key:part,label:title,min:0,max,baseline:base[part]*scale,
        read:()=>Math.round(hsv[part]*scale),format:v=>v+(part==='h'?'°':'%'),
        dirty:()=>Math.abs(hsv[part]-base[part])>.00001,
        write:(n,first)=>{hsv[part]=n/scale;set(toHex(hsv),first)}
      });
      row.dataset.channel=part;
    }
  }
  const side=$('#details');
  let timeDial;
  // A quick Save or tab change should use the settled time, even mid-glide.
  document.addEventListener('click',e=>{
    if(timeDial&&e.target.closest('button'))timeDial.finish();
  },true);
  function timeControl(panel,label,base){
    const row=document.createElement('div');
    row.className='scene-clock';
    row.innerHTML='<div class="clock-label"><span></span></div><div class="clock-time" aria-hidden="true"></div>';
    panel.append(row);
    const head=row.firstChild;
    head.firstChild.textContent=label;
    timeDial=ruler(row,row.lastChild,{
      clock:true,label,max:1439,value:pet.scene.minutes,format:clockText,unit:5,step:15,major:60,
      change:(sceneTime,first)=>edit({sceneTime,syncTime:false},first)
    });
    const revert=resetButton(head,label,()=>{
      timeDial.set(base.sceneTime);
      edit({sceneTime:base.sceneTime,syncTime:base.syncTime});
      timeDial.track.focus({preventScroll:true});
    });
    updates.push(()=>{
      const minutes=pet.scene.minutes;
      if(timeDial.value!==minutes)timeDial.set(minutes);
      revert.disabled=state.sceneTime===base.sceneTime&&state.syncTime===base.syncTime;
    });
  }
  function updateOverflow(){
    side.classList.toggle('more-above',side.scrollTop>2);
    side.classList.toggle('more-below',side.scrollHeight-side.clientHeight-side.scrollTop>2);
  }
  side.addEventListener('scroll',updateOverflow,{passive:true});
  new ResizeObserver(updateOverflow).observe(side);
  function details(fields){
    const panel=side;
    panel.replaceChildren();
    panel.scrollTop=0;
    const base=reference(tab,model.picks[tab]);
    for(const [key,label,min,max] of fields){
      if(key==='sceneTime'){timeControl(panel,label,base);continue}
      if(min===undefined){colorEditor(panel,key,label,base[key]);continue}
      const suffix=['angle','tilt'].includes(key)?'°':'%';
      slider(panel,{
        key,label,min,max,baseline:base[key],
        format:v=>v+suffix,read:()=>state[key],
        write:(n,first)=>edit({[key]:n},first)
      });
    }
    if(fields.length && tab==='Scene'){
      const sync=document.createElement('label');
      sync.className='sync';
      sync.innerHTML='Sync with local time<input type="checkbox" role="switch">';
      const box=sync.lastChild;
      box.onchange=()=>{
        sound(box.checked?'on':'off');
        timeDial.set(pet.scene.minutes);
        edit({syncTime:box.checked,sceneTime:pet.scene.minutes});
      };
      panel.append(sync);
      updates.push(()=>{box.checked=state.syncTime});
    }
  }


  function tile(root,label,art,action){
    const wrap=document.createElement('div');
    wrap.className='tile';
    const b=button(wrap,'',()=>{
      if(b.getAttribute('aria-pressed')!=='true')sound('pick');
      action();
    });
    const text=document.createElement('span');
    text.textContent=label;
    b.className='pick';
    b.append(art,text);
    b.title=label;
    root.append(wrap);
    return b;
  }
  function partTiles(){
    const grid=$('.choices'),part=parts[tab];
    grid.replaceChildren();
    grid.setAttribute('aria-label',tab+' presets');
    grid.dataset.part=tab;
    part.choices.forEach(([name,patch],index)=>{
      let art;
      if(tab==='Scene'){
        const sky=sceneAt(patch.sceneTime);
        art=document.createElement('i');
        art.style.setProperty('--sky','linear-gradient(165deg,'+sky.edge+','+sky.center+' 76%,'+sky.floor+')');
        art.style.setProperty('--sun',sky.tone==='dark'?'#fff4cc':'#fffdf3');
      }else if(tab==='Orb'){
        art=document.createElement('i');
        art.style.setProperty('--orb',patch.lamp);
      }else art=thumbnail(part.art,patch.material??index);
      const pick=tile(grid,name,art,()=>{
        if(model.picks[tab]===index)return;
        remember();
        model.picks[tab]=index;
        // Carry a palette into a new material, pattern or eye shape. An orb
        // tile is itself a colour choice, and existing edits always win.
        if(model.palette&&tab!=='Orb'){
          const key=channels.find(k=>colorParts[k]===tab);
          if(key && !model.edits[token()]?.[key])changePart(tab,{[key]:model.palette[key]});
        }
        render();
        grid.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      });
      pressed(pick,index===model.picks[tab]);
      const restore=resetButton(pick.parentNode,name+' preset',()=>{
        remember();
        delete model.edits[token(tab,index)];
        paint();
        pick.focus({preventScroll:true});
      });
      updates.push(()=>{restore.hidden=!model.edits[token(tab,index)]});
    });
  }
  function choose(source,look){
    if(source===model.source)return;
    remember();
    if(modified())drafts.set(model.source,model);
    model=drafts.has(source)?structuredClone(drafts.get(source)):design(source,look);
    drafts.delete(source);
    paint();
  }
  const portraits=new Map();
  function portrait(item){
    if(portraits.has(item.id))return portraits.get(item.id);
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=192;
    const io=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      io.disconnect();
      if(pet.dataset.renderer==='webgl2')pet.drawPreview(item.look,canvas);
    });
    io.observe(canvas);
    portraits.set(item.id,canvas);
    return canvas;
  }
  const list=$('.presets'),createButton=$('#create-look');
  function selectedLook(){
    return list.querySelector('[aria-pressed=true]')||createButton;
  }
  function revealSelection(strip){
    const pick=strip.querySelector('[aria-pressed=true]');
    if(!pick||!strip.clientWidth)return;
    const frame=strip.getBoundingClientRect(),box=pick.getBoundingClientRect();
    if(box.left<frame.left||box.right>frame.right)
      strip.scrollLeft+=box.left-frame.left+(box.width-frame.width)/2;
    if(box.top<frame.top||box.bottom>frame.bottom)
      strip.scrollTop+=box.top-frame.top+(box.height-frame.height)/2;
  }
  function revealLook(){revealSelection(list)}
  new ResizeObserver(revealLook).observe(list);
  const deletion=$('#delete-dialog');
  $('#cancel-delete').onclick=()=>deletion.close();
  function confirmDeletion(item){
    const error=$('#delete-error');
    error.textContent='';
    $('#delete-title bdi').textContent=item.label;
    deletion.style.setProperty('--coat',item.look.color);
    const preview=deletion.querySelector('canvas');
    preview.getContext('2d').clearRect(0,0,preview.width,preview.height);
    pet.drawPreview(item.look,preview);
    $('#confirm-delete').onclick=()=>{
      if(!LumaLooks.remove(item.id)){
        error.textContent='Couldn’t delete this preset. Please try again.';
        return;
      }
      sound('off');
      // Undo may restore edits to other looks, but never a deleted preset.
      const histories=session?[past,future,session.past,session.future]:[past,future];
      for(const history of histories){
        for(let i=history.length-1;i>=0;i--){
          if(history[i].model.source===item.id)history.splice(i,1);
          else history[i].drafts.delete(item.id);
        }
      }
      const closeGap=effects.removePreset(list,item.id,item.look.color);
      portraits.delete(item.id);
      drafts.delete(item.id);
      if(model.source===item.id){
        const next=currentLook();
        model=drafts.get(next.id)??design(next.id,next.look);
        drafts.delete(next.id);
      }
      if(session){
        session.before.drafts.delete(item.id);
        if(session.before.model.source===item.id)session.before=snapshot();
      }
      deletion.close();
      render();
      closeGap?.();
      selectedLook().focus({preventScroll:true});
    };
    deletion.showModal();
  }
  function resetLook(source,target){
    remember();
    if(model.source===source)model=design(source,model.base);
    else drafts.delete(source);
    paint();
    target.focus({preventScroll:true});
  }
  createButton.onclick=()=>{
    choose('custom',{...defaults,sceneTime:state.sceneTime,syncTime:state.syncTime});
    if(phone.matches)closeCategory(true);
    else enterEditor();
  };
  const resetCustom=resetButton(createButton.parentElement,'custom preset',()=>resetLook('custom',createButton));
  function gallery(){
    list.replaceChildren();
    function add(source,label,art,select){
      function activate(editing){
        const origin=source===model.source?null:art.getBoundingClientRect();
        select();
        if(editing)enterEditor();
        else if(phone.matches)revealLook();
        if(origin)effects.arrive(pet,origin);
      }
      const b=tile(list,label,art,()=>activate(false));
      b.parentElement.dataset.source=source;
      if(!phone.matches){
        const edit=button(b.parentElement,'',()=>activate(true));
        edit.className='edit-look';
        edit.title='Edit '+label;
        edit.setAttribute('aria-label',edit.title);
        edit.append(icon('edit'));
      }
      const reset=resetButton(b.parentElement,label+' preset',()=>resetLook(source,b));
      updates.push(()=>{
        const active=source===model.source;
        pressed(b,active);
        reset.hidden=active?!modified():!drafts.has(source);
      });
      return b.parentElement;
    }
    for(const [name,patch] of Object.entries(looks)){
      add(name,name,thumbnail('look',name.toLowerCase()),()=>choose(name,{
        ...defaults,...patch,sceneTime:state.sceneTime,syncTime:state.syncTime
      }));
    }
    const {items}=LumaLooks.read();
    items.forEach((item,index)=>{
      const label=item.name||'Luma '+(items.length-index);
      const wrap=add(item.id,label,portrait(item),()=>choose(item.id,item.look));
      const remove=button(wrap,'',()=>confirmDeletion({...item,label}));
      remove.className='delete-look';
      remove.title='Delete '+label;
      remove.setAttribute('aria-label',remove.title);
      remove.setAttribute('aria-haspopup','dialog');
      remove.setAttribute('aria-controls',deletion.id);
      remove.append(icon('close'));
    });
    updates.push(()=>{
      resetCustom.hidden=model.source==='custom'?!modified():!drafts.has('custom');
    });
  }
  const modes=$('#studio-modes'),modifier=$('#modifier'),extras=$('#studio-actions');
  const fieldsBar=$('#fields'),choices=$('.choices'),motion=$('#motion-list');
  const editActions=$('#edit-actions');
  // Move the original controls, preserving the stage, undo history and playback.
  const placements=[
    [$('.tools'),$('header'),$('#more-tools')],[$('#shuffle'),extras],[$('#send-luma'),extras],
    [$('#download'),extras],[$('#studio-sound'),extras],[$('.create-actions'),modifier],
    [$('#mix-colors'),modifier],[side,modifier],[choices,modifier],[palettePanel,$('.panel'),editActions]
  ].map(([node,parent,before])=>({node,parent,before,home:document.createComment(node.id||node.className)}));
  function layout(){
    if(phone.matches){
      if(palettePanel.matches(':popover-open'))palettePanel.hidePopover();
      palettePanel.removeAttribute('popover');
      palettePanel.style.top='';
      motion.setAttribute('popover','auto');
      for(const {node,parent,before,home} of placements){
        node.before(home);
        parent.insertBefore(node,before||null);
      }
      editing=false;
      tool='home';
    }else{
      if(extras.matches(':popover-open'))extras.hidePopover();
      if(motion.matches(':popover-open'))motion.hidePopover();
      motion.removeAttribute('popover');
      finishSession(true);
      for(const {node,home} of placements)if(home.isConnected)home.replaceWith(node);
      palettePanel.setAttribute('popover','auto');
      delete document.body.dataset.tool;
      tool='looks';
    }
    render();
  }
  extras.addEventListener('click',e=>{
    if(e.target.closest('#shuffle,#download,#send-luma') && extras.matches(':popover-open'))extras.hidePopover();
  });

  // Within a category undo/redo is local. Apply records the whole preview as
  // one edit. Cancel restores the original look and its previous redo chain.
  function finishSession(apply){
    if(!session)return;
    const changed=past.length>0;
    const {before}=session;
    ({past,future}=session);
    session=null;
    if(!apply)({model,drafts}=before);
    else if(changed)pushHistory(before);
  }
  function closeCategory(apply){
    if(!session)return;
    sound(apply?'on':'off');
    finishSession(apply);
    const key=editing?tab:tool;
    editing=false;
    tool='home';
    render();
    modes.querySelector('[data-tool="'+key+'"]').focus({preventScroll:true});
  }
  modes.onclick=e=>{
    const choice=e.target.closest('[data-tool]');
    if(!choice||session)return;
    const key=choice.dataset.tool;
    session={before:snapshot(),past,future};
    past=[];future=[];
    editing=Object.hasOwn(parts,key);
    if(editing)tab=key;
    tool=editing?'edit':key;
    field='presets';
    fieldsBar.scrollLeft=choices.scrollLeft=0;
    editActions.querySelector('h2').textContent=choice.textContent;
    sound('tab');
    render();
    const active=$('#fields:not([hidden]) [aria-pressed=true]')||$('.panel [aria-pressed=true]');
    (active||$('#apply-edit')).focus({preventScroll:true});
  };
  $('#apply-edit').onclick=()=>closeCategory(true);
  $('#discard-edit').onclick=()=>closeCategory(false);

  const presetNames={Body:'Shape',Coat:'Material',Eyes:'Shape',Pattern:'Style',Orb:'Presets'};
  const shortLabels={
    color:'Color',iris:'Color',accent:'Color',lamp:'Color',square:'Corners',ear:'Ears',
    locks:'Clumps',length:'Length',frizz:'Fluff',thickness:'Strands',stitch:'Stitch',
    relief:'Depth',fuzz:'Fuzz',angle:'Angle',sparkle:'Sparkle'
  };
  function phoneFields(fields){
    // Scene presets and the clock work together, without another submenu.
    const scene=tab==='Scene';
    const host=scene?$('#editor'):modifier;
    if(choices.parentElement!==host)host.append(choices);
    fieldsBar.hidden=scene;
    if(scene)return fields;
    if(!fields.some(([key])=>key===field))field='presets';
    fieldsBar.replaceChildren();
    const options=tab==='Pattern'?parts.Pattern.fields:fields;
    for(const [key,label] of [['presets',presetNames[tab]],...options]){
      const b=button(fieldsBar,shortLabels[key]||label,()=>{
        if(field===key)return;
        sound('tab');
        field=key;
        render();
        fieldsBar.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      });
      if(shortLabels[key])b.setAttribute('aria-label',label);
      if(key==='presets')b.prepend(modes.querySelector('[data-tool="'+tab+'"] svg').cloneNode(true));
      else if(channels.includes(key)){
        const sample=document.createElement('i');
        b.prepend(sample);
        updates.push(()=>{sample.style.backgroundColor=state[key]});
      }else b.prepend(icon(key));
      b.disabled=key!=='presets'&&!available([key]);
      pressed(b,key===field);
    }
    choices.hidden=field!=='presets';
    return fields.filter(([key])=>key===field);
  }
  function render(){
    timeDial?.destroy();
    timeDial=null;
    updates.length=0;
    paint();
    const mobile=phone.matches;
    if(mobile){
      document.body.dataset.tool=tool;
      modes.hidden=tool!=='home';
      editActions.hidden=tool==='home';
      modifier.hidden=tool==='home';
      $('.create-actions').hidden=tool!=='looks';
      $('#mix-colors').hidden=tool!=='colors';
      palettePanel.hidden=tool!=='colors';
    }else{
      for(const node of [$('.create-actions'),$('#mix-colors'),palettePanel])node.hidden=false;
    }
    $('#start').hidden=editing||tool!=='looks';
    $('#editor').hidden=!editing;
    choices.hidden=!editing;
    side.hidden=!editing;
    if(editing){
      if(!mobile){
        for(const b of $('#tabs').children){
          const active=b.textContent===tab;
          pressed(b,active);
          if(active)moveTabPill(b);
        }
      }
      const fields=parts[tab].fields.filter(available);
      details(mobile?phoneFields(fields):fields);
      if(!choices.hidden)partTiles();
      side.hidden=!side.childElementCount;
    }else if(tool==='looks')gallery();
    for(const update of updates)update();
    updateOverflow();
    if(!editing&&tool==='looks')revealLook();
    if(mobile){
      if(editing)for(const strip of [fieldsBar,choices])revealSelection(strip);
      else if(tool==='colors')revealSelection($('.palette-grid'));
    }
  }
  function enterEditor(){
    sound('on');
    editing=true;
    render();
    $('#tabs [aria-pressed=true]').focus({preventScroll:true});
  }
  $('#looks').onclick=()=>{
    sound('off');
    editing=false;
    render();
    selectedLook().focus({preventScroll:true});
  };
  for(const part of Object.keys(parts))button($('#tabs'),part,()=>{
    if(tab===part)return;
    sound('tab');
    tab=part;
    field='presets';
    render();
  });
  pet.addEventListener('clocktick',()=>paint());
  movesPanel($('#motion-list'));
  $('#undo').onclick=()=>travel(past,future);
  $('#redo').onclick=()=>travel(future,past);

  $('#shuffle').onclick=()=>{
    sound('bounce');
    const pick=a=>a[Math.floor(Math.random()*a.length)];
    const next={...defaults,sceneTime:state.sceneTime,syncTime:state.syncTime};
    for(const [k,,min,max] of Object.values(parts).filter(part=>part!==parts.Scene).flatMap(part=>part.fields)){
      if(max!==undefined)next[k]=Math.round(min+Math.random()*(max-min));
    }
    Object.assign(next,{color:pick(colors),accent:pick(colors),lamp:pick(colors.slice(0,-1)),
      pattern:pick([0,1,2,3]),shape:Math.floor(Math.random()*eyeShapes.length),material:pick([0,0,1,2,4,4,5,5]),
      power:100, density:95, sparkle:100,iris:next.color==='#242439'?'#ffffff':'#181527'});
    remember();
    if(model.source!=='custom'&&modified())drafts.set(model.source,model);
    drafts.delete('custom');
    model=design('custom',next);
    render();
    effects.arrive(pet,$('#shuffle').getBoundingClientRect());
  };
  const ready=$('#ready'), nickname=$('#nickname');
  let savedLook;
  nickname.value=initial?.name || '';
  function saveName(){
    if(savedLook)LumaLooks.rename(savedLook.id,nickname.value);
  }
  nickname.oninput=()=>{effects.stopName();saveName()};
  nickname.onfocus=effects.stopName;
  $('#suggest').onclick=()=>{
    sound('pick');
    const names=['Mochi','Taro','Bubbles','Peach','Miso','Pip','Clover','Marshmallow','Nimbus','Kiwi','Tofu','Maple'];
    const choices=names.filter(n=>n!==nickname.value);
    const before=nickname.value;
    nickname.value=choices[Math.floor(Math.random()*choices.length)];
    effects.rollName(nickname,before);
    saveName();
  };
  $('#save').onclick=()=>{
    if(session)closeCategory(true);
    if(colorFrame)showColors();
    pet.playMove(null);
    savedLook=LumaLooks.save(state);
    if(savedLook)sound('saved');
    nickname.value=savedLook?.name || '';
    $('#saved-status').textContent=savedLook?'Saved to your collection':'Couldn’t save on this device. You can still share Luma.';
    ready.classList.toggle('unsaved',!savedLook);
    ready.style.setProperty('--coat',state.color);
    $('#saved-pet').src=pet.snapshot(0);
    ready.showModal();
  };
  ready.onclose=()=>{
    effects.stopName();
    if(!savedLook)return;
    drafts.delete(savedLook.id);
    model=design(savedLook.id,savedLook.look);
    render();
  };
  $('#close-ready').onclick=()=>ready.close();
  $('#share-saved').onclick=()=>{sound('tab');LumaShare.open(pet,true,nickname.value)};
  $('#send-luma').onclick=()=>{
    if(colorFrame)showColors();
    sound('tab');
    pet.playMove(null);
    const id=LumaLooks.idFor(state);
    const match=LumaLooks.read().items.find(item=>item.id===id);
    LumaShare.open(pet,true,match?.name);
  };
  $('#download').onclick=()=>{
    if(colorFrame)showColors();
    sound('tick');
    const a=document.createElement('a');
    a.download='luma.png';a.href=pet.snapshot();a.click();
    effects.download(pet,phone.matches?$('#more-tools'):$('#download'),a.href);
  };
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.target.matches?.('input[type=text]'))return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();if(e.shiftKey)travel(future,past);else travel(past,future);
    }
  });
  phone.addEventListener('change',layout);
  layout();
  checkRenderer();
  new MutationObserver(checkRenderer).observe(pet,{attributes:true,attributeFilter:['data-renderer']});
})();
