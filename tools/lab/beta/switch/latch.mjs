// CORIUM | original mechanical two-stage latch and console resonance.
// Offline synthesis at build time, without decoded assets or foreign samples.
import {createHash} from 'node:crypto';
const hz=32000,pi=Math.PI;
const modes=[
  [184,.083,.39],[341,.035,.19],[608,.052,.22],[1061,.045,.126],
  [1573,.024,.091],[2386,.028,.080],[2867,.011,.048],[4315,.009,.045]
];
export function latch(kind){
  if(!['action','command'].includes(kind))throw Error('Invalid phase');
  const fire=kind==='action',duration=fire?.41:.36,len=Math.round(hz*duration);
  let seed=fire?0xc011c0de:0x13ac4ee9;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648)-1;
  const signal=new Float64Array(len);
  function bolt(start,pitch,mass,body,decay){
    const at=Math.round(start*hz),initial=modes.map(()=>rand()*pi);
    let previous=0,smooth=0;
    for(let i=at;i<len;i++){
      const t=(i-at)/hz,x=rand(),attack=1-Math.exp(-t*3800);
      smooth+=.38*(x-smooth);
      let tap=(x-previous)*.31*Math.exp(-t*440)+smooth*.75*Math.exp(-t*114);
      previous=x;
      for(let k=0;k<modes.length;k++){
        const [f,tau,a]=modes[k];
        tap+=a*Math.sin(2*pi*pitch*f*t+initial[k])*Math.exp(-t/(tau*decay));
      }
      // Damped frame resonance drops in pitch as the latch seats.
      tap+=body*Math.sin(2*pi*(92*t+.91*(1-Math.exp(-t*91))))*Math.exp(-t*25);
      signal[i]+=mass*attack*tap;
    }
  }
  bolt(.002,fire?1.24:1.08,fire?.57:.74,.15,.76);
  bolt(.019,1.69,.17,.06,.38);
  bolt(fire?.095:.074,fire?.88:1.17,fire?1:.82,fire?.86:.57,fire?1:.84);
  bolt(fire?.117:.092,fire?1.8:1.41,.21,.10,.54);
  const room=new Float64Array(len);
  let peak=0,lo=0,hi=0;
  for(let i=0;i<len;i++){
    const t=i/hz;
    const slide=fire?.092:.071;
    const scrape=rand()*Math.max(0,1-Math.abs(t/slide*2-1));
    lo+=.13*(scrape-lo);hi+=.52*(scrape-hi);
    const air=(hi-lo)*.125;
    const x=signal[i]+air+.12*(signal[i-447]||0)-.075*(signal[i-799]||0)+.052*(signal[i-1359]||0);
    room[i]=Math.tanh(1.24*x)*Math.min(1,(len-1-i)/(hz*.026));
    peak=Math.max(peak,Math.abs(room[i]));
  }
  const wav=Buffer.alloc(44+len*2);
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(hz,24);wav.writeUInt32LE(hz*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);
  wav.write('data',36);wav.writeUInt32LE(len*2,40);
  for(let i=0;i<len;i++)wav.writeInt16LE(Math.round(room[i]/peak*25890),44+i*2);
  const record={file:'assets/audio/sfx/switch-'+kind+'.wav',duration,
    rightsRecord:'CORIUM · original synthesized latch · no external samples · tools/lab/beta/switch/latch.mjs',
    sha256:createHash('sha256').update(wav).digest('hex')};
  return {record,bytes:wav};
}
