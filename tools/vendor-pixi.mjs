// Pin the official MIT-licensed UMD build; never run third-party install scripts.
// Vendor generation is a build step, not a player-side CDN dependency.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const exec=promisify(execFile),version='8.23.0';
const pinnedIntegrity='sha512-RkWSwo+mAR0d7MKnJ20IjKkWGPdFh1C0adBRYYLa+SGdxTfbrr6RnQyZZRwjBaG/bDAIQqgBcTBbiNsN6iKFVQ==';
const pinnedBundle='a2c8ff6d25df3c712e87c7e4a2ddd9e2e2387e2fba01ee9f26d935ed183c0a3b';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const dest=fileURLToPath(new URL('../dist/assets/vendor/',import.meta.url));
const js=path.join(dest,'pixi-'+version+'.min.js'),license=path.join(dest,'pixi-'+version+'-LICENSE.txt');
const valid=async()=>{try{return sha256(await fs.readFile(js))===pinnedBundle&&(await fs.readFile(license,'utf8')).includes('MIT License')}catch{return false}};
export async function ensurePixiVendor(){
  if(await valid())return;
  const temp=await fs.mkdtemp(path.join(tmpdir(),'corium-pixi-'));
  try{
    const {stdout}=await exec('npm',['pack','pixi.js@'+version,'--ignore-scripts','--json','--pack-destination',temp,'--registry=https://registry.npmjs.org/'],{cwd:temp,maxBuffer:16*1024*1024,timeout:180000});
    const [pack]=JSON.parse(stdout);
    if(pack.version!==version||path.basename(pack.filename)!==pack.filename||!pack.integrity?.startsWith('sha512-'))throw Error('Unexpected PixiJS package');
    const archive=path.join(temp,pack.filename);
    const actual='sha512-'+createHash('sha512').update(await fs.readFile(archive)).digest('base64');
    if(actual!==pack.integrity||actual!==pinnedIntegrity)throw Error('PixiJS archive integrity mismatch');
    const extract=async name=>(await exec('tar',['-xOf',archive,'package/'+name],{encoding:'buffer',maxBuffer:16*1024*1024})).stdout;
    if(JSON.parse(await extract('package.json')).version!==version)throw Error('PixiJS version mismatch');
    const bundle=await extract('dist/pixi.min.js'),notice=await extract('LICENSE');
    if(sha256(bundle)!==pinnedBundle||!notice.toString().includes('MIT License'))throw Error('PixiJS vendor files missing');
    await fs.mkdir(dest,{recursive:true});
    await fs.writeFile(js,bundle);await fs.writeFile(license,notice);
    console.log('Vendored PixiJS '+version+' '+actual+' bundle sha256='+createHash('sha256').update(bundle).digest('hex'));
  }finally{await fs.rm(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await ensurePixiVendor();
