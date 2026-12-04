// Public-facing revisions have three digits after the decimal. Content hashes still pin individual releases.
import {readFileSync,writeFileSync} from 'node:fs';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const mode=process.argv[2];
if(!['small','large','check'].includes(mode))throw Error('Use npm run build:bump -- small or large');
const pkg=JSON.parse(read('package.json'));
const [major,minor,patch]=pkg.version.split('.').map(Number);
if(!Number.isInteger(major)||!Number.isInteger(minor)||minor>999||patch!==0)throw Error('Expected major.minor.0');
const next=major*1000+minor+({small:1,large:10,check:0})[mode];
const label=Math.floor(next/1000)+'.'+String(next%1000).padStart(3,'0');
const printed='v'+label;
const tags=/\bv\d+\.\d{2,3}\b/g;
const plans=new Map();
function stage(file,replace){
  const input=read(file);
  const output=replace(input);
  if(input!==output)plans.set(file,output);
}
function replaceRequired(text,pattern,value){
  if(text.search(pattern)<0)throw Error('Missing version marker '+pattern);
  return text.replace(pattern,value);
}
for(const file of ['dist/index.html','tools/lab/admin/index.html','tools/lab/admin/login.html','tools/lab/kit-download.html','dist/playtest/index.html']){
  stage(file,text=>{
    let result=replaceRequired(text,tags,printed);
    if(file==='dist/index.html')result=result.replace(/(\?v=)[\d.]+(?=")/g,'$1'+label);
    return result;
  });
}
for(const file of ['tools/lab/server.mjs','tools/lab/kit.py']){
  stage(file,text=>replaceRequired(text,/CORIUM-v\d+\.\d{2,3}-Studio\.zip/g,'CORIUM-'+printed+'-Studio.zip'));
}
stage('dist/territos/battle-v15.js',text=>replaceRequired(text,/engineVersion \|\| '[\d.]+'/,"engineVersion || '"+label+"'"));
stage('tools/lab/sim.mjs',text=>replaceRequired(text,/spec\.engineVersion\|\|'[\d.]+'/,"spec.engineVersion||'"+label+"'"));
for(const file of ['README.md','START_HERE.md','docs/STATUS.md']){
  stage(file,text=>replaceRequired(text,/^# CORIUM v\d+\.\d{2,3}/,'# CORIUM '+printed));
}
pkg.version=Math.floor(next/1000)+'.'+next%1000+'.0';
stage('package.json',()=>JSON.stringify(pkg,null,2)+'\n');
if(mode==='check'&&plans.size)throw Error('Build labels disagree with package.json: '+[...plans.keys()].join(', '));
for(const [file,content] of plans)writeFileSync(new URL('../'+file,import.meta.url),content);
console.log('CORIUM '+printed);
