import assert from 'node:assert/strict';
import test from 'node:test';
import {join} from 'node:path';
import {readFileSync} from 'node:fs';
import {releaseVersion} from './release-version.mjs';

test('one build per delivered change, including repeat assembly and patch rollover',()=>{
  const code='a'.repeat(40),stamp='b'.repeat(18),other='c'.repeat(18);
  const last={version:'2.001',release:stamp,delivery:code};
  assert.equal(releaseVersion(null,stamp,code),'2.001');
  assert.equal(releaseVersion(last,stamp,undefined),'2.001');
  assert.equal(releaseVersion(last,other,code),'2.001');
  assert.equal(releaseVersion(last,other,'d'.repeat(40)),'2.002');
  assert.equal(releaseVersion({...last,version:'2.009'},other),'2.010');
  assert.equal(releaseVersion({...last,version:'2.999'},other),'3.000');
  assert.throws(()=>releaseVersion({...last,version:'bad'},other));
});
test('the account HUD, launcher and both player manifests advertise one version',()=>{
  const get=f=>readFileSync(join(process.env.CORIUM_PLAYER||'.',f),'utf8');
  const {version,release}=JSON.parse(get('release.json'));
  for(const f of ['three-build.json','beta-build.json']){
    const m=JSON.parse(get(f));
    assert.equal(m.version,version);
    assert.equal(m.release,release);
  }
  for(const f of ['index.html','command.html']){
    const body=get(f);
    assert.ok(body.includes('v'+version+' · BETA'));
    assert.ok(body.includes('beta-portal.js?v='+version+'&rev='+release));
  }
  assert.ok(get('beta-portal.js').includes("const build='"+version+"',endpoint="));
  assert.ok(get('unity-beta/index.html').includes("productVersion:'"+version+"'"));
});
