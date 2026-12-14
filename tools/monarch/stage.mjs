// Shared book integration. Legacy preview builds always copy the original first.
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {one,movement,abilities,actives} from './rules.mjs';
import {demo} from './demo.mjs';
export const version='1.400';
export const sourceFile=new URL('./monarch.js',import.meta.url);
function crest(id){
  // Tactical marker, never a substitute for a signed portrait or token.
  if(!/^M(0[1-9]|1\d|20)$/.test(id))return '';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 110"><rect width="96" height="110" fill="#142635"/><path fill="#253f52" stroke="#e3c489" stroke-width="2" d="M12 16L48 6L84 16V60L48 94L12 60Z"/><path fill="#eed49d" d="M26 29L39 38L48 20L57 38L70 29L65 49H31ZM32 52H64V56H32Z"/><text x="48" y="76" font-size="17" font-family="sans-serif" text-anchor="middle" fill="white">'+id+'</text></svg>';
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
export function books(src){
  if(!src.includes('FactionRegistry.active()'))throw Error('Missing book faction list');
  return src.replaceAll('FactionRegistry.active()','reviewFactions()');
}
export function catalog(src){
  src=books(src);
  src=one(src,'const tags={', "const tags={standard:'이동 설치',breakthrough:'이동',oath:'방어',bell:'공격 설치',");
  src=one(src,"const powerLabel={","const powerLabel={oath:'기본 보호막 흡수',");
  return one(src,"['orbital','bomb'].includes(s.effect)","['orbital','bomb','bell'].includes(s.effect)");
}
export async function build(input,out){
  if(!input||!out)throw Error('Expected a verified Three player and a NEW preview directory');
  input=resolve(input);out=resolve(out);
  if(out===input||out.startsWith(input+'/')||input.startsWith(out+'/'))throw Error('Use separate sibling paths');
  const meta=JSON.parse(await readFile(join(input,'three-build.json')));
  if(meta.renderer!=='three'||meta.version!=='1.350')throw Error('Recheck the adapter against the new release before updating');
  await mkdir(out);
  await cp(input,out,{recursive:true});
  await installBooks(out,meta);
}
export async function installBooks(out,meta,beta=false){
  const patch=async(path,fn)=>{
    const file=join(out,'territos',path),src=await readFile(file,'utf8');
    const next=fn(src);if(src===next)throw Error('No changes to '+path);
    await writeFile(file,next);
  };
  await cp(sourceFile,join(out,'territos/factions/monarch.js'));
  await patch('battle-v15.js',movement);
  await patch('factions/abilities.js',abilities);
  await patch('factions/actives.js',actives);
  await patch('v17/expedition.js',s=>one(books(s),"['공속',displayAttackSpeed(u.spd)]","['속도',u.spd]"));
  await patch('v17/skill-catalog.js',catalog);
  await patch('v17/skill-book.js',s=>one(books(s),"['burst','bomb','orbital','trap']","['burst','bomb','orbital','trap','bell']"));
  await patch('v17/skill-demo.js',s=>demo(s,beta));
  // Keep concept-art notes out of the player's character history.
  const storyFields=beta?'[u.memory]':'[u.memory,u.art]';
  await patch('v17/elite-stories.js',s=>s+'\nfor(const u of MonarchRoster)EliteStories[u.id]='+storyFields+';\n');
  await patch('v16/portraits.js',s=>crest.toString()+'\n'+one(s,'return portraits.get(id)',"return crest(id)||portraits.get(id)"));
  await patch('v17/shell.js',s=>one(s,'(u,back=false)=>tokenBase+',"(u,back=false)=>crest(u.id)||tokenBase+"));
  if(!beta)await patch('v17/elite-dossier-viewer.js',s=>one(s,"status.textContent='모델 준비 중'",`status.textContent='모델 준비 중';
      if(id.startsWith('M')){
        const u=unitById(id);
        stage.querySelector('.eliteModelFallback').remove();
        host.querySelector('.eliteModelTools').hidden=true;
        host.querySelector('.eliteModelTop').lastElementChild.textContent='v1.400 · 검토안';
        const block=document.createElement('div');block.className='knightReview';
        const img=document.createElement('img');img.src=PortraitArt.url(id);img.alt='';
        const note=document.createElement('div');note.textContent=u.specialty;
        const text=document.createElement('p');text.textContent=u.tactics;
        block.append(img,note,text);stage.append(block,status);
      }`));
  const htmlFile=join(out,'index.html'),original=await readFile(htmlFile,'utf8');
  let html=one(original,'<script src="./territos/v16/portraits.js','<script src="./territos/factions/monarch.js?v=1.400"></script><script src="./territos/v16/portraits.js');
  if(!beta)html=one(html,'v1.350 · BETA','v'+version+' · 도감 검토').replaceAll('1.350',version);
  html=one(html,'</head>',`<style>.knightReview{position:absolute;inset:15% 6% 13%;display:flex;align-items:center;justify-content:center;flex-direction:column;text-align:center;color:#f0d39b;font-weight:700;gap:6px}.knightReview img{height:48%;max-width:75%}.knightReview p{margin:0;color:#d3e6ed;font-size:12px;max-width:21em;word-break:keep-all;line-height:1.5}.eliteExhibit[data-model-state=pending] .eliteModelTools{display:none}.eliteExhibit[data-model-state=pending] .eliteModelStage::after{display:none}.eliteExhibit[data-model-state=pending] [data-model-status]{position:absolute;inset:auto 0 3%;transform:none;font-size:11px;text-align:center;color:#9ab6c0}</style></head>`);
  await writeFile(htmlFile,html);
  if(!beta)await writeFile(join(out,'three-build.json'),JSON.stringify({...meta,version,reviewOnly:true,baseVersion:meta.version,reviewRoster:80,playableRoster:60},null,2)+'\n');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await build(process.argv[2],process.argv[3]);
