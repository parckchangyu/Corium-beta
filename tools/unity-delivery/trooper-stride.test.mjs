import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {runInNewContext} from 'node:vm';

// Execute the injected scalar vertex math on the same fitted dimensions
// as the player. Keep the weights in one place: the actual WebGL shader.
const source=readFileSync(new URL('ground-material.js',import.meta.url),'utf8');
const stride=runInNewContext(source+'\n;coriumStrideSource');
const shader=stride(`uniform vec4 hlslcc_mtx4x4unity_ObjectToWorld[4];
in highp vec4 in_POSITION0;
// _Gait _Travel _Style _Step _Action _Duty
void main(){
    u_xlat0.xyz = _Size.xyz * u_xlat4.xyz + in_POSITION0.xyz;
}`);
const code=shader.slice(shader.indexOf('if(_Gait<.5)'),shader.indexOf('u_xlat0.xyz = _Size.xyz'))
  .replace(/float fitted(Height|Depth)=.*?;/g,'')
  .replace(/float d=max\(\.001,length\(.*?;/,'const d=fittedDepth;')
  .replaceAll('float ','const ')
  .replace(/u_xlat4\.xyz\*=(.*?);/g,'u_xlat4.x*=$1;u_xlat4.y*=$1;u_xlat4.z*=$1;');
const deform=runInNewContext(`(()=>{
  const {abs,max,sqrt,sign}=Math,inversesqrt=n=>1/sqrt(n);
  const clamp=(v,a,b)=>max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
  function smoothstep(a,b,v){const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)}
  return (rest,fittedHeight,fittedDepth,_Style,_Step,_Travel,_Action,_Duty,_Gait=0,u_xlat4={})=>{
    ${code}
    return u_xlat4;
  }
})()`);
const vec=(x=0,y=0,z=0,w=0)=>({x,y,z,w});

test('a planted boot holds its travel while the weapon and helmet remain continuous at centre',()=>{
  for(const s of [-1,1]){
    const pose=p=>deform(p,.6696,.432,vec(0,0,0,1),vec(s,1,1),vec(0,.5,s,.7),vec(1,.5,0,1),vec(1,0,s));
    assert.ok(Math.abs(pose(vec(.24,.001)).z*.432-.109*s)<1e-6);
    for(const y of [.03,.21,.49,.73,.86])for(const z of [-.35,0,.35]){
      const a=pose(vec(-1e-6,y,z)),b=pose(vec(1e-6,y,z));
      assert.ok(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<1e-5);
    }
  }
});

test('the paired paws never cross or fold the belly during a full stride',()=>{
  for(const depth of [.36,.61,.95])for(const x of [-.23,.23])for(const step of [-1,1]){
    let previous=-Infinity;
    for(let i=-50;i<=50;i++){
      const z=i/100,t=Math.min(1,Math.max(0,(z+.109)/.218));
      const old=Math.sign(x)*(1-2*t*t*(3-2*t));
      const prior=vec(0,0,.196*step*old);
      const moved=deform(vec(x,.05,z),.67,depth,vec(),vec(step),vec(),vec(),vec(),1,prior);
      assert.ok(z+moved.z>previous);
      previous=z+moved.z;
    }
  }
});

test('equipped infantry across the four factions retain their proportions in recoil',()=>{
  const root=process.env.CORIUM_PLAYER||'.';
  const boot=readFileSync(join(root,'unity-beta/index.html'),'utf8');
  const art=boot.match(/streamingAssetsUrl:\s*['"](art-[a-f0-9]{12})['"]/)[1];
  const catalog=JSON.parse(readFileSync(join(root,'assets/three/squads/manifest.json'))).models;
  const factions=new Set();
  for(const model of catalog.filter(m=>m.locomotion==='foot')){
    const {faction,tier,file}=model;
    factions.add(faction);
    const b=readFileSync(join(root,'unity-beta',art,'Corium',file)),len=b.readUInt32LE(12);
    const doc=JSON.parse(b.subarray(20,20+len)),primitive=doc.meshes[0].primitives[0];
    function read(i,n){
      const a=doc.accessors[i],v=doc.bufferViews[a.bufferView];
      const offset=b.byteOffset+28+len+(v.byteOffset||0)+(a.byteOffset||0);
      const Type=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType];
      return new Type(b.buffer,offset,n*a.count);
    }
    const index=read(primitive.indices,1),pos=read(primitive.attributes.POSITION,3);
    const {min,max}=doc.accessors[primitive.attributes.POSITION];
    const size=max.map((x,i)=>x-min[i]),height=model.height||[0,.6696,.9576,1.2744][tier];
    const width=Math.min([0,.453,.497,.951][tier],size[0]*height/size[1]);
    const depth=Math.min([0,.432,.767,.95][tier],size[2]*height/size[1]);
    const style=vec(+(faction==='astra'),+(faction==='monarch'),+(faction==='black_comet'),+(faction==='union'));
    const rest=new Float32Array(pos.length),moved=new Float32Array(pos.length);
    for(let k=0;k<pos.length;k+=3){
      const q=vec(.5-(pos[k]-min[0])/size[0],(pos[k+1]-min[1])/size[1],(pos[k+2]-min[2])/size[2]-.5);
      const d=deform(q,height,depth,style,vec(0,-.47),vec(0,0,-.92,.08),vec(1),vec(1,0,-1));
      rest.set([q.x*width,q.y*height,q.z*depth],k);
      moved.set([(q.x+d.x)*width,(q.y+d.y)*height,(q.z+d.z)*depth],k);
    }
    const length2=(v,i,j)=>(v[i]-v[j])**2+(v[i+1]-v[j+1])**2+(v[i+2]-v[j+2])**2;
    for(let k=0;k<index.length;k++){
      const i=index[k]*3,j=index[k%3===2?k-2:k+1]*3;
      const old=length2(rest,i,j),next=length2(moved,i,j);
      if(old>1e-10)assert.ok(next>=old*.25&&next<=old*2.56,file+' stretched edge '+k);
    }
  }
  assert.equal(factions.size,4);
});
