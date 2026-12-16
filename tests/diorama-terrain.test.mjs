import {test} from 'node:test';
import assert from 'node:assert/strict';
import {land} from '../dist/territos/v17/diorama-land.mjs';

// One cell projects to 42 px horizontally and 23 px vertically on each axis.
// A slope this steep along the camera axis would fold the height field.
const projectionLimit=23*Math.SQRT2;
const divisions=12;
const stages=Array.from({length:20},(_,i)=>i+1);
function near(a,b,epsilon=1e-7){
  if(!(Math.abs(a-b)<epsilon))assert.fail(`Expected ${a} to match ${b}`);
}

test('all 20 reliefs are distinct and continuous along all 112 shared tile edges',()=>{
  const shapes=new Set();
  for(const stage of stages){
    const {base,height,min,max}=land(stage);
    assert.equal(base,0);
    assert.ok(min<base&&max>base);
    const centres=Array.from({length:64},(_,i)=>height(i%8,Math.floor(i/8)).toFixed(3));
    shapes.add(centres.join(','));
    // Check each seam from both sides, including midpoints of triangle edges.
    const eps=1e-6;
    for(let seam=.5;seam<7;seam++)for(let j=0;j<=8*divisions*2;j++){
      const t=j/(2*divisions)-.5;
      for(const sign of [-1,1]){
        assert.ok(Math.abs(height(seam+sign*eps,t)-height(seam,t))<eps*projectionLimit);
        assert.ok(Math.abs(height(t,seam+sign*eps)-height(t,seam))<eps*projectionLimit);
      }
    }
    // From the last interior cell centre to the exterior edge, all four
    // carrier approaches stay flat even when the corresponding site is empty.
    for(let j=0;j<=8*divisions;j++)for(let k=0;k<=divisions/2;k++){
      const t=j/divisions-.5;
      for(const edge of [-k/divisions,7+k/divisions]){
        assert.equal(height(edge,t),base);
        assert.equal(height(t,edge),base);
      }
    }
  }
  assert.equal(shapes.size,20);
});

test('feet interpolate both triangles of each mesh quad and every face clears the viewing ray',()=>{
  for(const stage of stages){
    const field=land(stage),{height,standingHeight}=field;
    assert.equal(field.divisions,divisions);
    let min=Infinity,max=-Infinity,slope=0;
    for(let row=0;row<8*divisions;row++)for(let col=0;col<8*divisions;col++){
      const x=col/divisions-.5,y=row/divisions-.5,d=1/divisions;
      const a=height(x,y),b=height(x+d,y),c=height(x,y+d),f=height(x+d,y+d);
      min=Math.min(min,a,b,c,f);
      max=Math.max(max,a,b,c,f);
      // A planar triangle's centroid is the average of its three vertices.
      // Coastal Blender faces use the NW-SE diagonal, inland faces NE-SW.
      if(stage<=5){
        near(standingHeight(x+d*2/3,y+d/3),(a+b+f)/3);
        near(standingHeight(x+d/3,y+d*2/3),(a+c+f)/3);
        slope=Math.max(slope,Math.hypot(b-a,f-b)/d,Math.hypot(f-c,c-a)/d);
      }else{
        near(standingHeight(x+d/3,y+d/3),(a+b+c)/3);
        near(standingHeight(x+d*2/3,y+d*2/3),(b+c+f)/3);
        slope=Math.max(slope,Math.hypot(b-a,c-a)/d,Math.hypot(f-c,f-b)/d);
      }
    }
    assert.ok(slope<projectionLimit,`Stage ${stage} has an occluding slope`);
    // Adjacent Float32 heights are differenced and multiplied by 12.
    near(slope,field.slope,2e-5);
    near(min,field.min,1e-6);
    near(max,field.max,1e-6);
  }
});

test('a projected foot selects its own cell throughout a complete camera orbit',()=>{
  for(const stage of stages){
    const {height,standingHeight,tileHeight}=land(stage);
    for(let x=0;x<8;x++)for(let y=0;y<8;y++){
      const h=standingHeight(x,y);
      near(h,height(x,y));
      near(h,tileHeight(x,y));
      // The worst possible inverse projected displacement is |h| / (23√2)
      // for any real yaw, including those between the sampled headings.
      assert.ok(Math.abs(h)/projectionLimit<.5);
      for(let deg=0;deg<360;deg++){
        const angle=deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
        const u=x-3.5,v=y-3.5;
        const sx=42*(u*(c+s)+v*(s-c)),sy=23*(u*(c-s)+v*(c+s))-h;
        const pickedX=Math.floor(4+((c+s)*sx/42+(c-s)*sy/23)/2);
        const pickedY=Math.floor(4+((s-c)*sx/42+(c+s)*sy/23)/2);
        assert.equal(pickedX,x);
        assert.equal(pickedY,y);
      }
    }
  }
});
