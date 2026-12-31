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
  const canvas=sky.querySelector('canvas');
  const stage=document.querySelector('.stage');
  const pet=stage.querySelector('luma-pet');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false});
  let scene, frame, modelHeight, ground;
  function schedule(){
    if(!frame && scene && gl)frame=requestAnimationFrame(draw);
  }
  function measure(){
    stage.style.setProperty('--height',stage.offsetHeight+'px');
    const model=pet.getBoundingClientRect();
    modelHeight=model.height;
    ground=model.top-sky.getBoundingClientRect().top+modelHeight*.89;
    sky.style.setProperty('--feet',ground+'px');
    schedule();
  }
  const resize=new ResizeObserver(measure);
  for(const el of [stage,pet,panel,sky])resize.observe(el);
  window.studioLight=next=>{
    if(scene===next)return;
    scene=next;
    sky.style.setProperty('--sky-center',scene.center);
    sky.style.setProperty('--sky-edge',scene.edge);
    sky.style.setProperty('--floor',scene.floor);
    schedule();
  };
  if(!gl)return;
  const texture=document.createElement('canvas'), ctx=texture.getContext('2d');
  // A seamless studio sweep. The movable lamp and contact shadows are
  // composited with the rig, so idle movement never repaints this texture.
  function paintSky(){
    const w=canvas.width,h=canvas.height;
    if(texture.width!==w)texture.width=w;
    if(texture.height!==h)texture.height=h;
    const petSize=modelHeight*h/sky.clientHeight;
    const feet=ground*h/sky.clientHeight;
    const wall=ctx.createLinearGradient(0,feet-petSize*.29,0,feet-petSize*.10);
    wall.addColorStop(0,scene.edge);
    wall.addColorStop(.3,scene.edge);
    wall.addColorStop(.86,scene.floor);
    wall.addColorStop(1,scene.floor);
    ctx.fillStyle=wall;
    ctx.fillRect(0,0,w,h);
    function light(x,y,rx,ry,color,strength){
      ctx.save();
      ctx.translate(x,y);ctx.scale(rx,ry);
      const grad=ctx.createRadialGradient(0,0,0,0,0,1);
      grad.addColorStop(0,color);
      grad.addColorStop(.48,color+'90');
      grad.addColorStop(1,color+'00');
      ctx.fillStyle=grad;ctx.globalAlpha=strength;
      ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    light(w*(.42-scene.angle*.0032),feet-petSize*.48,Math.max(.75*w,petSize),feet*.94,scene.center,.78);
    light(w*.5,feet+petSize*.04,Math.max(w*.72,petSize*1.3),petSize*.21,scene.center,.57);
    light(w*.5,h,w,h-feet,scene.edge,.38);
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
    if(!w||!h||!modelHeight)return;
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
  canvas.addEventListener('webglcontextlost',()=>canvas.style.opacity='0');
})();
