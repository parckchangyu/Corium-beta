// Reproducible offline art preparation. No Python packages or font rasterizer are shipped to clients.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {mkdir,access} from 'node:fs/promises';
const exec=promisify(execFile);
const root=fileURLToPath(new URL('../',import.meta.url));
const env=path.join(root,'.corium-lab','native-art-venv-v1');
const python=path.join(env,process.platform==='win32'?'Scripts/python.exe':'bin/python');
const packages=['Pillow==11.3.0','fonttools==4.59.2','brotli==1.2.0'];
const run=async(program,args,timeout=240000)=>{const {stdout,stderr}=await exec(program,args,{cwd:root,timeout,maxBuffer:8*1024*1024});if(stdout)process.stdout.write(stdout);if(stderr)process.stderr.write(stderr)};
export async function ensureNativeArt(){
  await mkdir(path.dirname(env),{recursive:true});
  try{
    await access(python);
    await run(python,['-c','import PIL,fontTools,brotli; assert PIL.__version__=="11.3.0" and fontTools.__version__=="4.59.2" and brotli.__version__=="1.2.0"']);
  }catch{
    await run(process.platform==='win32'?'python':'python3',['-m','venv',env]);
    await run(python,['-m','pip','install','--disable-pip-version-check','--no-input','--only-binary=:all:',...packages]);
  }
  // A cold bake competes with the full WebGL regression suite on shared hosts.
  await run(python,['tools/art/bake-native-renderer.py'],600000);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await ensureNativeArt();
