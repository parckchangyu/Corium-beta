// Every sound is synthesized locally. The simulation clock drives choreography,
// while Web Audio envelopes and stereo positioning run on the audio clock.
import { CAPTAINS } from './config.js';

const weapons = new Map(CAPTAINS.map(c => [c.id,c.archetype]));
const signatures = {
  tank: [138,38,980,.31], sniper: [235,43,3400,.36],
  assault: [168,53,1880,.19], scout: [206,69,2480,.14],
  trooper: [193,82,1770,.10]
};
const vary = () => .92 + Math.random()*.16;
const bounded = (value,min,max) => Math.min(max,Math.max(min,value));

export class Soundscape {
  constructor({enabled=true,volume=.65}={}) {
    this.enabled=Boolean(enabled);
    this.volume=bounded(volume,0,1);
    this.paused=false;
    this.context=null;
    this.voices=new Set();
    this.cooldowns=new Map();
    this.engagements=new Map();
    this.lastEvent=0;
    this.lastTime=-1;
    this.sampleAt=0;
    this.stepTime=-1;
    this.seaAt=0;
    this.state=null;
    this.destroyed=false;
  }
  get running() {
    return this.enabled && !this.paused && this.context?.state==='running';
  }
  async unlock() {
    if(!this.enabled || this.destroyed) return false;
    try {
      if(!this.context) {
        const Context=globalThis.AudioContext || globalThis.webkitAudioContext;
        if(!Context) return false;
        const ctx=this.context=new Context();
        this.output=ctx.createGain();
        this.output.gain.value=this.volume;
        this.limiter=ctx.createDynamicsCompressor();
        this.limiter.threshold.value=-16;
        this.limiter.knee.value=12;
        this.limiter.ratio.value=5;
        this.output.connect(this.limiter);
        this.limiter.connect(ctx.destination);
        this.grain=ctx.createBuffer(1,Math.ceil(3*ctx.sampleRate),ctx.sampleRate);
        const data=this.grain.getChannelData(0);
        for(let index=0;index<data.length;index++) data[index]=Math.random()*2-1;
      }
      if(this.context.state!=='running') await this.context.resume();
      return !this.destroyed && this.enabled && this.context?.state==='running';
    } catch { return false }
  }
  setEnabled(value) {
    this.enabled=Boolean(value);
    if(!this.enabled) this._silence();
  }
  setPaused(value) {
    this.paused=Boolean(value);
    if(this.paused) this._silence();
  }
  _silence() {
    for(const voice of this.voices) this._release(voice,true);
    this.engagements.clear();
  }
  _release(voice,stop=false) {
    if(!this.voices.delete(voice)) return;
    for(const source of voice.sources) {
      source.onended=null;
      if(stop) {try {source.stop()} catch {/* already ended */}}
    }
    for(const node of voice.nodes) node.disconnect();
  }
  _voice(pan,priority) {
    if(!this.running) return null;
    // One voice is a complete multi-layer action. UI and battle transients
    // can reclaim space from gravel or surf, never the other way around.
    if(this.voices.size>=16) {
      const victim=[...this.voices].find(v=>v.priority<priority);
      if(!victim) return null;
      this._release(victim,true);
    }
    const ctx=this.context;
    const output=ctx.createStereoPanner?.() || ctx.createGain();
    if(output.pan) output.pan.value=bounded(Number(pan)||0,-1,1)*.85;
    output.connect(this.output);
    const voice={output,priority,sources:[],nodes:[output],remaining:0};
    this.voices.add(voice);
    return voice;
  }
  _layer(voice,type,start,duration,amplitude,high,low,attack=.003) {
    if(!voice) return;
    const ctx=this.context, at=ctx.currentTime+.003+start, end=at+duration;
    const noise=type==='bandpass' || type==='lowpass' || type==='highpass';
    const source=noise?ctx.createBufferSource():ctx.createOscillator();
    const gain=ctx.createGain();
    if(noise) {
      source.buffer=this.grain;
      source.loop=true;
      const filter=ctx.createBiquadFilter();
      filter.type=type;
      filter.Q.value=type==='bandpass'?.9:.65;
      filter.frequency.setValueAtTime(high,at);
      filter.frequency.exponentialRampToValueAtTime(low,end);
      source.connect(filter);
      filter.connect(gain);
      voice.nodes.push(filter);
    } else {
      source.type=type;
      source.frequency.setValueAtTime(high,at);
      source.frequency.exponentialRampToValueAtTime(low,end);
      source.connect(gain);
    }
    gain.gain.setValueAtTime(.00001,at);
    gain.gain.exponentialRampToValueAtTime(amplitude,at+attack);
    gain.gain.exponentialRampToValueAtTime(.00001,end);
    gain.connect(voice.output);
    voice.nodes.push(gain,source);
    voice.sources.push(source);
    voice.remaining++;
    source.onended=()=>{ if(--voice.remaining===0) this._release(voice) };
    if(noise) source.start(at,Math.random()*2.7);
    else source.start(at);
    source.stop(end+.012);
  }
  playUI(kind='click') {
    const v=this._voice(0,4);
    if(!v) return;
    const base=({select:720,confirm:940,cancel:480,error:240})[kind]||610;
    this._layer(v,'bandpass',0,.041,.19,2700*vary(),1350);
    this._layer(v,'triangle',.005,.067,.09,base*vary(),base*.64);
    if(kind==='confirm' || kind==='error')
      this._layer(v,'sine',.055,.10,.08,base*1.2,kind==='confirm'?base*1.6:base*.7);
  }
  _shot(event,pan,feint=false) {
    const key=event.kind==='trooper'?'trooper':weapons.get(event.captainId)||'assault';
    const [top,bottom,cut,length]=signatures[key], pitch=vary();
    const v=this._voice(pan,feint?1:key==='trooper'?2:3);
    if(!v) return;
    const power=(feint?.30:key==='trooper'?.54:1)*(event.counter?.76:1);
    this._layer(v,'lowpass',0,feint?.055:.10,.67*power,(cut+1550)*pitch,cut*.52);
    this._layer(v,'sine',0,length,.62*power,top*pitch,bottom);
    this._layer(v,'bandpass',.018,length*.95,.30*power,cut*pitch,cut*.31);
    if(key==='assault' || event.guard)
      this._layer(v,'bandpass',.052,.072,.31*power,cut*1.65,cut*.51);
    if(key==='sniper' && !feint)
      this._layer(v,'bandpass',.10,.29,.18*power,3500*pitch,850);
    if(key==='tank' && !feint)
      this._layer(v,'triangle',.022,.22,.25,88*pitch,29);
  }
  _step(pan,heavy=false) {
    const v=this._voice(pan,1);
    const strength=heavy?1:.57;
    this._layer(v,'lowpass',0,.125,.31*strength,640*vary(),140);
    this._layer(v,'sine',0,.10,.18*strength,110*vary(),44);
    this._layer(v,'highpass',.019,.073,.094*strength,1800,3100,.009);
  }
  _allow(name,time,interval) {
    if(time<(this.cooldowns.get(name)??-Infinity)) return false;
    this.cooldowns.set(name,time+interval);
    return true;
  }
  _event(e,pan,now) {
    switch(e.type) {
      case 'engage':
        this.engagements.set(e.unitId,{event:e,beat:0});
        break;
      case 'shot':
        if(!e.counter) this.engagements.delete(e.unitId);
        if(e.kind!=='trooper' || this._allow('rifle',now,.075)) this._shot(e,pan);
        break;
      case 'miss': case 'dodge':
        this.engagements.delete(e.unitId);
        break;
      case 'hit': {
        if(!this._allow('impact',now,.055)) break;
        const v=this._voice(pan,3), intensity=e.amount>=50?1:.58, pitch=vary();
        this._layer(v,'bandpass',.012,.09,.53*intensity,2250*pitch,760);
        this._layer(v,'triangle',.013,.14,.26*intensity,160*pitch,53);
        this._layer(v,'sine',.026,.11,.10*intensity,547*pitch,504*pitch);
        this._layer(v,'bandpass',.039,.15,.19*intensity,3900*pitch,1700);
        break;
      }
      case 'death': {
        this.engagements.delete(e.unitId);
        const v=this._voice(pan,3), power=e.kind==='captain'?1:.54;
        this._layer(v,'lowpass',0,.45,.70*power,2200*vary(),100);
        this._layer(v,'sine',.013,.36,.44*power,117,32);
        this._layer(v,'bandpass',.11,.29,.32*power,3200,370);
        break;
      }
      case 'move':
        if(!e.carrier) {this._step(pan,true);break}
        // Carrier departure uses the longer turbine envelope.
      case 'withdraw': case 'deploy': case 'launch': {
        if(e.type==='launch' && !this._allow('launch',now,1.2)) break;
        const v=this._voice(pan,2), launch=e.type==='launch', up=e.type==='withdraw'||e.carrier;
        const length=launch?.26:.7, power=launch?.36:1;
        this._layer(v,'lowpass',0,length,.56*power,up?320:1550,up?2100:230,.055);
        this._layer(v,'triangle',.02,length,.18*power,up?50:163,up?173:44,.045);
        this._layer(v,'bandpass',length*.44,length*.44,.25*power,1350,390);
        break;
      }
      case 'loot': case 'deposit': case 'upgrade': {
        if(e.team===1 && e.type!=='loot') break;
        if(e.type==='deposit' && !this._allow('deposit',now,1.2)) break;
        const v=this._voice(pan,e.type==='loot'?4:2), loot=e.type==='loot';
        this._layer(v,'bandpass',0,.075,loot?.25:.14,3400,1100);
        this._layer(v,'triangle',.012,.12,.11,loot?620:445,loot?615:440);
        this._layer(v,'sine',.074,.23,loot?.19:.09,loot?930:660,loot?918:650);
        break;
      }
      case 'phase': {
        const v=this._voice(0,2), action=e.phase==='action';
        this._layer(v,'lowpass',0,.24,.30,action?1000:510,170);
        this._layer(v,'triangle',.015,.22,.13,action?188:295,action?82:395);
        break;
      }
    }
  }
  update(state,{panFor}={}) {
    if(!state || this.destroyed) return;
    const now=state.elapsed||0, events=state.events||[], units=state.units||[];
    if(this.state!==state || now<this.lastTime) {
      this._silence();
      this.cooldowns.clear();
      this.state=state;
      this.lastEvent=0;
      this.sampleAt=0;
      this.stepTime=-1;
      this.seaAt=0;
    }
    this.lastTime=now;
    const audible=this.running && !state.paused && /^(action|command)$/.test(state.phase);
    if(!audible && this.voices.size) this._silence();
    const pan=point=>point && panFor?panFor(point.x,point.y):0;
    for(const event of events) {
      if(event.id<=this.lastEvent) continue;
      this.lastEvent=event.id;
      if(audible && now-event.t<.42) this._event(event,pan(event.type==='shot'?event.from:event.to||event.from),now);
    }
    if(!audible) return;
    for(const [id,job] of this.engagements) {
      const e=job.event, unit=units.find(u=>u.id===id), target=units.find(u=>u.id===e.targetId);
      if(!unit || unit.hp<=0 || !target || target.hp<=0 || now>=e.t+e.duration) {
        this.engagements.delete(id);
        continue;
      }
      const due=e.t+e.duration*[.25,.64][job.beat];
      if(now>=due) {
        if(now-due<.22) this._shot(e,pan(unit),true);
        if(++job.beat===2) this.engagements.delete(id);
      }
    }
    if(now>=this.sampleAt) {
      const movers=units.filter(u=>u.kind==='trooper' && u.x>=0 && u.lastMove>this.stepTime && now-u.lastMove<.28 && u.launchAt!==u.lastMove);
      if(movers.length) this._step(pan(movers[Math.floor(Math.random()*movers.length)]));
      this.stepTime=now;
      this.sampleAt=now+.21;
      const miner=units.find(u=>u.status==='mining');
      if(miner && this._allow('mining',now,1.03*vary())) {
        const v=this._voice(pan(miner),1), pitch=vary();
        this._layer(v,'bandpass',0,.11,.19,1800*pitch,630);
        this._layer(v,'sine',.006,.14,.065,780*pitch,730*pitch);
        this._layer(v,'bandpass',.07,.075,.08,2600,1200);
      }
    }
    if(now>=this.seaAt) {
      this.seaAt=now+1.9*vary();
      const v=this._voice((Math.random()-.5)*1.1,0);
      this._layer(v,'lowpass',0,2.5,.19,580*vary(),140,.66);
      this._layer(v,'bandpass',.24,2,.06,1600,660,.57);
    }
  }
  destroy() {
    this.destroyed=true;
    this._silence();
    this.output?.disconnect();
    this.limiter?.disconnect();
    this.context?.close().catch(()=>{});
    this.context=null;
    this.grain=null;
    this.state=null;
  }
}
