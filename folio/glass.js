/*
 * Lens adapted from https://codepen.io/shingidad/pen/jEPxMgW
 * Copyright (c) 2025 shingidad
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
(()=>{
  const sky=document.querySelector('.sky'), panel=document.querySelector('.panel');
  const canvas=sky.querySelector('canvas'), motes=sky.querySelector('.motes');
  for(let i=0;i<34;i++){
    const dot=document.createElement('i');
    dot.style.cssText='left:'+((i*61.8)%100)+'%;top:'+((i*47.27)%92)+'%;animation-delay:-'+i*1.37+'s;animation-duration:'+(8+i%7)+'s';
    motes.append(dot);
  }
  const stage=document.querySelector('.stage');
  new ResizeObserver(()=>stage.style.setProperty('--height',stage.offsetHeight+'px')).observe(stage);
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false});
  const pet=stage.querySelector('luma-pet');
  const {places}=window.LumaThemes;
  const plates=new Map();
  let scene, background, frame, plate;
  function preparePlate(id){
    if(id==='studio'){
      plate=null;
      sky.style.backgroundImage='';
      return;
    }
    let image=plates.get(id);
    if(!image){
      image=new Image();
      image.src='/folio/scenes/'+id+'.webp';
      plates.set(id,image);
    }
    image.decode().then(()=>{
      if(background!==id)return;
      plate={image,place:places[id]};
      sky.style.backgroundImage='url('+image.src+')';
      schedule();
    }).catch(()=>{
      plates.delete(id);
      if(background===id){
        plate=null;
        sky.style.backgroundImage='url(/folio/scenes/'+id+'-thumb.webp)';
        canvas.style.opacity='0';
      }
    });
  }
  function schedule(){
    if(!frame&&scene&&gl)frame=requestAnimationFrame(draw);
  }
  window.studioLight=(next,id)=>{
    if(scene===next && background===id)return;
    if(background!==id){
      background=id;
      preparePlate(id);
    }
    scene=next;
    document.body.classList.toggle('night-sky',scene.minutes<265||scene.minutes>1200);
    sky.style.setProperty('--sky-center',scene.center);
    sky.style.setProperty('--sky-edge',scene.edge);
    schedule();
  };
  if(!gl)return;
  const texture=document.createElement('canvas'), ctx=texture.getContext('2d');
  function landscape(w,h){
    const {place,image}=plate;
    const bounds=sky.getBoundingClientRect();
    const model=pet.getBoundingClientRect();
    // Anchor the ground under the feet, including when the mobile dock changes height.
    const feet=(model.top-bounds.top+model.height*.88)*h/bounds.height;
    const height=Math.max(feet/place.ground,Math.min(h,w/1.5),w/2.25);
    const width=Math.max(w,height*1.5);
    const x=(w-width)*place.focus, y=feet-height*place.ground;
    ctx.drawImage(image,x,y,width,height);
    // On tall phones the remainder behind the controls fades into the local palette.
    if(y+height<h){
      ctx.drawImage(image,0,image.height-2,image.width,2,x,y+height-1,width,h-y-height+1);
    }
    const fade=ctx.createLinearGradient(0,feet,0,h);
    fade.addColorStop(0,place.page+'00');
    fade.addColorStop(1,place.page);
    ctx.fillStyle=fade;
    ctx.fillRect(0,0,w,h);
    const delta=scene.minutes-place.minutes;
    const amount=Math.abs(Math.sin(delta*Math.PI/1440));
    ctx.globalAlpha=.56*amount;
    ctx.fillStyle=scene.edge;
    ctx.fillRect(0,0,w,h);
    ctx.globalAlpha=1;
  }
  // Bake soft light into one texture. The lens only needs to redraw on layout or sky changes.
  function paintSky(){
    const w=canvas.width,h=canvas.height;
    if(texture.width!==w)texture.width=w;
    if(texture.height!==h)texture.height=h;
    ctx.resetTransform();ctx.globalAlpha=1;
    if(plate){
      landscape(w,h);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
      return;
    }
    const dark=document.documentElement.dataset.theme==='dark';
    const night=document.body.classList.contains('night-sky');
    const low=dark||night;
    ctx.scale(w,h);
    ctx.fillStyle=scene.edge;
    ctx.fillRect(0,0,1,1);
    ctx.fillStyle=dark?'#131830e8':'#8199ef55';
    ctx.fillRect(0,0,1,1);
    function light(x,y,r,color,alpha){
      const grad=ctx.createRadialGradient(x,y,0,x,y,r);
      grad.addColorStop(0,color);grad.addColorStop(1,color.replace('rgb(', 'rgba(').replace(')',',0)')+(color[0]==='#'?'00':''));
      ctx.globalAlpha=alpha;ctx.fillStyle=grad;ctx.fillRect(0,0,1,1);
    }
    light(.08,.45,.58,low?'#4384af':'#6de3ff',.54);
    light(.93,.32,.6,low?'#9771d4':'#ffaada',.57);
    light(.54-scene.angle*.003,.35,.54,scene.center,dark?.38:.96);
    light(.5,.60,.38,low?'#85ceff':'#fff9df',.53);
    light(.6,1,.46,low?'#3142b9':'#8779ff',.62);
    for(let i=0;i<3;i++){
      ctx.beginPath();ctx.moveTo(-.1,.32+i*.19);
      ctx.bezierCurveTo(.35,.86+i*.08,.65,.95-i*.2,1.1,.3+i*.27);
      ctx.lineTo(1.1,1);ctx.lineTo(-.1,1);ctx.closePath();
      const grad=ctx.createLinearGradient(0,.42,0,1);
      const tint=['#f9faff','#98eaff','#ffa9d9'][i];
      grad.addColorStop(0,tint+'00');grad.addColorStop(.6,tint);grad.addColorStop(1,tint+'00');
      ctx.globalAlpha=low?.13:.37;ctx.fillStyle=grad;ctx.fill();
      ctx.lineWidth=.001;ctx.strokeStyle='#fff';ctx.stroke();
    }
    ctx.globalAlpha=1;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,texture);
  }
  const program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);
  }
  attach(gl.VERTEX_SHADER,'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}');
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    uniform sampler2D sky;
    uniform vec2 resolution;
    uniform vec4 box;
    uniform float radius;
    void main(){
      vec2 uv=vec2(gl_FragCoord.x/resolution.x,1.-gl_FragCoord.y/resolution.y);
      vec2 d=uv-box.xy;
      vec2 p=(abs(d)-box.zw)*vec2(resolution.x/resolution.y,1.)+radius;
      vec2 corner=max(p,0.)/radius;
      float distanceToEdge=radius*(length(corner)-1.)+min(max(p.x,p.y),0.);
      vec3 base=texture2D(sky,uv).rgb;
      if(distanceToEdge<1./resolution.y){
        distanceToEdge*=resolution.y;
        float bevel=exp(min(distanceToEdge,0.)/8.);
        vec2 q=abs(d)/box.zw;
        float lens=pow(q.x,6.)+pow(q.y,6.);
        vec2 warp=uv-d*(.025+.06*lens+.24*bevel);
        vec3 frost=vec3(0.);
        for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)
          frost+=texture2D(sky,warp+vec2(float(x),float(y))*.009).rgb;
        float rim=smoothstep(-3.,0.,distanceToEdge);
        vec3 glass=frost/9.+(.12*bevel+.26*rim)*(.7-.3*sign(d.y));
        base=mix(base,glass,1.-smoothstep(-1.,1.,distanceToEdge));
      }
      gl_FragColor=vec4(base,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const a=gl.getAttribLocation(program,'a');
  gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  const uniform=name=>gl.getUniformLocation(program,name);
  function draw(){
    frame=0;
    const w=sky.clientWidth,h=sky.clientHeight;
    if(!w||!h||(!plate && background!=='studio'))return;
    const scale=Math.min(1.25,1500/Math.max(w,h));
    if(canvas.width!==Math.round(w*scale))canvas.width=Math.round(w*scale);
    if(canvas.height!==Math.round(h*scale))canvas.height=Math.round(h*scale);
    gl.viewport(0,0,canvas.width,canvas.height);
    paintSky();
    const b=panel.getBoundingClientRect(), view=sky.getBoundingClientRect();
    gl.uniform2f(uniform('resolution'),canvas.width,canvas.height);
    gl.uniform4f(uniform('box'),(b.x-view.x+b.width/2)/w,(b.y-view.y+b.height/2)/h,b.width/2/w,b.height/2/h);
    gl.uniform1f(uniform('radius'),parseFloat(getComputedStyle(panel).borderRadius)/h);
    gl.drawArrays(gl.TRIANGLES,0,3);
    canvas.style.opacity='1';
  }
  const resize=new ResizeObserver(schedule);
  resize.observe(panel);resize.observe(sky);resize.observe(pet);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  canvas.addEventListener('webglcontextlost',()=>canvas.style.opacity='0');
})();
