// Run from source checkout. Validate against the game's actual camera and projection, not a second copy of the constants.
const fs=require('fs'),assert=require('node:assert/strict')
const file=process.argv[2]||'dist/territos/v16/world.js'
const src=fs.readFileSync(file,'utf8')
const view=Function(fs.readFileSync(__dirname+'/camera.js','utf8')+';return view')()
const cinema={at:s=>s.seq}
const world=Function('BattleCinema','TerrainRelief',src+';return TerritosWorld')(cinema,{forStage:()=>({max:0})})
let total=0
for(const [w,h] of [[844,390],[915,412],[1280,720],[1920,1080],[1024,768],[2340,1080]]){
 for(const age of [0,.55,1.45,2.35,6]){
  const model=view(w,h,age)
  for(let stage=1;stage<=20;stage++){
   const e=world.envFor(w,h,{site:[0,2],seq:{kind:'launch',span:2.35,age}},stage,false,{zoom:null,dx:0,dy:0,pixelRatio:1},age)
   for(let i=0;i<=8;i++)for(let j=0;j<=8;j++){
    const pt=e.plane(i-.5,j-.5)
    assert(Math.abs(pt.x-(model.x+(i-j)*model.k/Math.SQRT2))<1e-8)
    assert(Math.abs(pt.y-(model.y+(i+j-8)*model.k/Math.SQRT2*23/42))<1e-8)
    total++
   }
  }
  if(age===2.35)console.log(w,h,'board',model.k*Math.SQRT2*8,model.k*Math.SQRT2*8*23/42)
 }
}
console.log(total,'projected vertices passed at DPR 1')
