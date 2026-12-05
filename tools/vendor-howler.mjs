// Reproducibly vendor the official Howler UMD bundle, including spatial audio.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import path from 'node:path';
import * as fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const exec=promisify(execFile),version='2.2.4';
const integrity='sha512-iARIBPgcQrwtEr+tALF+rapJ8qSc+Set2GJQl7xT1MQzWaVkFebdJhR3alVlSiUf5U7nAANKuj3aWpwerocD5w==';
const sha256=b=>createHash('sha256').update(b).digest('hex');
const dest=fileURLToPath(new URL('../dist/assets/vendor/',import.meta.url));
const js=path.join(dest,'howler-'+version+'.min.js'),license=path.join(dest,'howler-'+version+'-LICENSE.txt'),stamp=path.join(dest,'.howler-'+version+'.sha256');
export async function ensureHowlerVendor(){
  try{
    const saved=JSON.parse(await fs.readFile(stamp,'utf8'));
    if(saved.integrity===integrity&&saved.bundle===sha256(await fs.readFile(js))&&saved.license===sha256(await fs.readFile(license)))return;
  }catch{}
  const temp=await fs.mkdtemp(path.join(tmpdir(),'corium-howler-'));
  try{
    const {stdout}=await exec('npm',['pack','howler@'+version,'--ignore-scripts','--json','--pack-destination',temp,'--registry=https://registry.npmjs.org/'],{cwd:temp,maxBuffer:4*1024*1024,timeout:180000});
    const [pack]=JSON.parse(stdout);
    if(pack.version!==version||path.basename(pack.filename)!==pack.filename)throw Error('Unexpected Howler package');
    const archive=path.join(temp,pack.filename),actual='sha512-'+createHash('sha512').update(await fs.readFile(archive)).digest('base64');
    if(actual!==integrity||actual!==pack.integrity)throw Error('Howler archive integrity mismatch');
    const extract=async name=>(await exec('tar',['-xOf',archive,'package/'+name],{encoding:'buffer',maxBuffer:4*1024*1024})).stdout;
    if(JSON.parse(await extract('package.json')).version!==version)throw Error('Howler version mismatch');
    const bundle=await extract('dist/howler.min.js'),notice=await extract('LICENSE.md');
    if(!bundle.toString().includes('2.2.4')||!notice.toString().includes('MIT'))throw Error('Howler vendor bundle/license missing');
    await fs.mkdir(dest,{recursive:true});await fs.writeFile(js,bundle);await fs.writeFile(license,notice);
    await fs.writeFile(stamp,JSON.stringify({integrity,bundle:sha256(bundle),license:sha256(notice)})+'\n');
    console.log('Vendored Howler '+version+' '+actual);
  }finally{await fs.rm(temp,{recursive:true,force:true})}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await ensureHowlerVendor();
