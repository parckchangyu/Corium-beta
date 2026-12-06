// Extract placement data from the pinned current BETA code, not guessed coordinates.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(process.argv[2],'utf8');
const data=vm.runInNewContext(src+'\n;({region:SECTORS[0].terrain,stages:Array.from({length:5},(_,i)=>seasonMap(i+1))})');
assert.equal(data.region,'quay');
for(const s of data.stages){
  assert.equal(s.mines.length,3);
  const all=[...s.mines,...s.obstacles];const keys=new Set();
  for(const [x,y] of all){
    assert(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<8&&y>=0&&y<8);
    const k=x+','+y;assert(!keys.has(k),'overlapping placement '+k);keys.add(k);
  }
}
fs.writeFileSync(process.argv[3],JSON.stringify({source_commit:'620b5895ea06e2784f8819daef6dee8fc70f57a3',source_path:'dist/territos/v17/season.js',region:data.region,grid:[8,8],stages:data.stages},null,2)+'\n');
console.log('Verified five current coastal layouts and 64-cell bounds.');
