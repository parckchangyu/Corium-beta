// Offline only. Read and write the same signed square-root log rotation as
// EliteRig.Curve. Quaternion distances are invariant to equivalent q and -q.
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3];
const gap=(a,b)=>360/Math.PI*Math.acos(Math.min(1,Math.abs(dot(a,b))));
function unpack(buffer,at){
  const log=[];
  for(let j=0;j<3;j++){
    const x=buffer.readInt8(at+j)/127;
    log.push(x*Math.abs(x));
  }
  const n=Math.hypot(...log),r=n*Math.PI/2;
  return [...log.map(x=>n?x*Math.sin(r)/n:0),Math.cos(r)];
}
function pack(buffer,at,q){
  const n=Math.hypot(q[0],q[1],q[2]);
  const k=n?Math.sign(q[3]||1)*Math.atan2(n,Math.abs(q[3]))*2/(n*Math.PI):0;
  for(let j=0;j<3;j++){
    const x=q[j]*k;
    buffer.writeInt8(Math.round(127*Math.sign(x)*Math.sqrt(Math.abs(x))),at+j);
  }
}
function interpolate(a,b,t){
  const d=dot(a,b),angle=Math.acos(Math.min(1,Math.abs(d)));
  if(angle<1e-7)return a;
  const u=Math.sin(angle*(1-t)),v=Math.sin(angle*t)*(d<0?-1:1);
  return a.map((x,j)=>(u*x+v*b[j])/Math.sin(angle));
}

// These are degrees per source key, not rendered frames. Only a local
// excursion larger than the arm's travel budget is refitted. Preserve the
// authored contact, anticipation, end pose, all 9 non-arm joints and hip.
export function keyLimit(name){
  if(name==='walk')return 20;
  if(/^attack[0-5]$/.test(name))return 60;
  if(name==='dodge')return 52;
  if(name==='critical'||name==='deploy'||name==='retreat')return 64;
  return 0;
}
const stride=51;
export function angularSpan(bytes){
  let peak=0;
  for(let bone=3;bone<9;bone++){
    let a=unpack(bytes,bone*3);
    for(let i=stride;i<bytes.length;i+=stride){
      const b=unpack(bytes,i+bone*3);
      peak=Math.max(peak,gap(a,b));a=b;
    }
  }
  return peak;
}
function fit(clip,offset,count,limit,loop){
  const q=Array.from({length:count},(_,i)=>unpack(clip,offset+i*stride));
  const original=q.slice(),end=count-1;
  // A step can immediately lead into another step. Close the wrist arc
  // over the final three keys without touching the planted legs.
  if(loop&&gap(q[0],q[end])>.001){
    for(let i=1;i<=3;i++){
      const t=i/3,k=end-3+i;
      q[k]=interpolate(q[k],q[0],t*t*(3-2*t));
    }
  }
  // Interpolate only the shortest interval spanning the excursion. When
  // the forearm flips out and back in one sample, prefer its two neighbours.
  for(let i=1;i<=end;i++){
    if(gap(q[i-1],q[i])<=limit)continue;
    let best;
    for(let len=2;len<=end&&!best;len++){
      for(let a=Math.max(0,i-len);a<=Math.min(i-1,end-len);a++){
        const b=a+len,travel=gap(q[a],q[b]);
        if(travel>len*limit*.95)continue;
        if(!best||travel<best.travel)best={a,b,travel};
      }
    }
    if(!best)throw Error('Gesture is shorter than the required travel time');
    const {a,b}=best;
    for(let k=a+1;k<b;k++)q[k]=interpolate(q[a],q[b],(k-a)/(b-a));
    i=b;
  }
  for(let i=1;i<end;i++)if(q[i]!==original[i])pack(clip,offset+stride*i,q[i]);
  if(loop)clip.copy(clip,offset+stride*end,offset,offset+3);
}
export function finishArms(input){
  const bank=Buffer.from(input);
  let cursor=0;
  const label=()=>{
    const n=bank.readUInt8(cursor++),start=cursor;cursor+=n;
    return bank.toString('utf8',start,cursor);
  };
  if(label()!=='EM2')throw Error('Wrong motion bank format');
  while(cursor<bank.length){
    const id=label(),clips=bank.readUInt8(cursor++);
    for(let j=0;j<clips;j++){
      const name=label(),count=bank.readUInt8(cursor++),limit=keyLimit(name);
      if(count<2||cursor+stride*count>bank.length)throw Error('Incomplete '+id+' '+name);
      if(limit)for(let bone=3;bone<9;bone++)fit(bank,cursor+3*bone,count,limit,name==='walk');
      cursor+=stride*count;
    }
  }
  return bank;
}
