const {createCanvas,loadImage}=require('@napi-rs/canvas'),fs=require('fs')
process.chdir(__dirname)
const html=fs.readFileSync('CORIUM-Quarry-Launch.html','utf8'),js=html.split('<script>')[1].split('</script>')[0]
new Function(js)
async function run(){
 const screen1=createCanvas(1280,720),ctx=screen1.getContext('2d'),stats={}
 const [bg,fg]=await Promise.all([...js.matchAll(/src='(data:[^']+)'/g)].map(v=>loadImage(Buffer.from(v[1].split(',')[1],'base64'))))
 const draw=new Function('screen1','ctx','bg','fg','stats',js.split('const ctx=')[0]+'let reduced=false,lines=false;'+js.slice(js.indexOf('function draw'),js.indexOf('let last='))+';return draw')(screen1,ctx,bg,fg,stats)
 for(let i=0;i<240;i++){
  draw(i/30)
  if([0,71,230].includes(i)){console.error(stats.textContent);fs.writeFileSync('shot'+i+'.jpg',screen1.toBuffer('image/jpeg',95))}
  if(!process.stdout.write(screen1.data()))await new Promise(r=>process.stdout.once('drain',r))
 }
}
run()
