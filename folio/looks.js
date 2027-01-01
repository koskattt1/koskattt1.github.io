// The portfolio and Studio use the same compact looks as shared links.
(() => {
  const defaults = {
    color:'#b4d2ed', accent:'#fef5ff', material:0, length:112, density:100, frizz:30,
    thickness:95, wind:0, locks:75, stitch:100, relief:100, fuzz:85, shine:90, pattern:0, blend:85, frequency:100,
    width:100, height:100, taper:0, square:0, ear:0, paws:100,
    shape:0, iris:'#110f19', eyes:100, gap:100, tilt:0, eyeY:0, sparkle:100,
    lamp:'#ffb453', orb:100, power:100, angle:0, sceneTime:840, syncTime:false
  };
  // Versioned, fixed-order values keep the link short and reject unknown inputs.
  const fields = {
    color:null,accent:null,material:5,length:[18,210],density:[35,100],frizz:175,
    thickness:[45,160],wind:[-100,100],locks:150,stitch:[55,190],relief:[20,155],
    fuzz:200,shine:180,pattern:3,blend:100,frequency:[40,190],width:[76,116],
    height:[76,111],taper:[-30,35],square:100,ear:100,paws:[65,138],shape:5,
    iris:null,eyes:[60,142],gap:[73,130],tilt:[-35,35],eyeY:[-55,45],sparkle:170,
    lamp:null,orb:[68,128],power:180,angle:[-180,180],sceneTime:1439
  };
  const keys=Object.keys(fields);
  const encode=look=>'1.'+keys.map(k=>fields[k]===null?look[k].slice(1):look[k].toString(36)).join('.');
  function decode(value){
    if(!value||value.length>200)return null;
    const parts=value.split('.');
    if(parts.shift()!=='1'||parts.length!==keys.length)return null;
    const look={syncTime:false};
    for(const k of keys){
      const raw=parts.shift();
      if(fields[k]===null){
        if(!/^[a-f0-9]{6}$/i.test(raw))return null;
        look[k]='#'+raw;
      }else{
        const [lo,hi]=Array.isArray(fields[k])?fields[k]:[0,fields[k]];
        const n=parseInt(raw,36);
        if(!Number.isInteger(n)||n.toString(36)!==raw||n<lo||n>hi)return null;
        look[k]=n;
      }
    }
    // Old saves and gift links can still use the discontinued Chrome finish.
    if(look.material===3)look.material=2;
    return look;
  }
  const cleanName=name=>String(name||'').replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,24);

  const key='ck.luma.collection.v1';
  // The clock setting belongs to this browser. A shared link freezes the light.
  const idFor=look=>(look.syncTime?'auto:':'')+encode(look);
  function unpack({id,name}={}){
    if(typeof id!=='string')return null;
    const look=decode(id.replace(/^auto:/,''));
    if(!look)return null;
    look.syncTime=id.startsWith('auto:');
    return {id:idFor(look),look,name:cleanName(name)};
  }
  function read(){
    try{
      const data=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(data?.items)){
        const items=data.items.filter(Boolean).map(unpack).filter(Boolean);
        return {items,current:data.current};
      }
      // Import the previous single save even if the personal theme was off.
      const old=JSON.parse(localStorage.getItem('ck.luma.v1'));
      if(old?.color){
        const item=unpack({id:idFor({...defaults,...old}),name:localStorage.getItem('ck.luma.name')});
        if(item)return {items:[item],current:item.id};
      }
    }catch{}
    return {items:[],current:'frost'};
  }
  function write(items,current){
    try{
      localStorage.setItem(key,JSON.stringify({current,items:items.map(({id,name})=>({id,name}))}));
      return true;
    }catch{return false}
  }
  function save(look){
    const {items}=read();
    const id=idFor(look);
    const item=items.find(item=>item.id===id) || unpack({id});
    if(!item || !write([item,...items.filter(old=>old.id!==item.id)],item.id))return null;
    return item;
  }
  function rename(id,name){
    const {items,current}=read();
    const item=items.find(item=>item.id===id);
    if(!item)return false;
    item.name=cleanName(name);
    return write(items,current);
  }
  function remove(id){
    const {items,current}=read();
    const remaining=items.filter(item=>item.id!==id);
    if(remaining.length===items.length)return false;
    // Keep even an empty collection so a legacy single save stays deleted.
    const next=current===id?(remaining[0]?.id??'frost'):current;
    return write(remaining,next);
  }
  function select(id){
    const {items}=read();
    return write(items,id);
  }
  window.LumaLooks={defaults,encode,decode,cleanName,key,idFor,read,save,rename,remove,select};
})();
