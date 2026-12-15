// Run after installPortal has installed the shared tap/drag entry point.
// Inspecting and attacking a visible miniature must agree. Leave movement,
// skills and the fallback for taps outside a posed body unchanged.
export function adaptThreePicking(source){
  const anchor='function fieldBodyAt(x,y){\n';
  if(source.split(anchor).length!==2)throw Error('Missing or ambiguous fieldBodyAt');
  return source.replace(anchor,anchor+`  if(!selection?.mode||selection.mode==='attack'){
    const posed=globalThis.CoriumThree?.bodyHit?.(c,state,x,y);
    if(posed)return posed;
  }
`);
}

// Draw one continuous bar. The ranges are sorted screen-space columns from
// the current pose. Combine overlaps so no column is dimmed twice.
export function adaptThreeHealth(source){
  const start="      g.fillStyle='#11212beb';g.fillRect(b.x-1.5,b.y-1.5,b.width+3,b.height+3);";
  const end='      g.fillStyle=teamColors[u.side];g.fillRect(b.x,b.y,b.width*hp,b.height);';
  const a=source.indexOf(start),b=source.indexOf(end);
  if(a<0||b<=a||a!==source.lastIndexOf(start)||b!==source.lastIndexOf(end))throw Error('Unexpected native HP drawing block');
  const paint=source.slice(a,b+end.length);
  return source.replace(paint,`      function drawBar(){
${paint.replace(/^/gm,'  ')}
      }
      if(!h.faceBands)drawBar();
      else{
        const right=Math.ceil(b.x+b.width+1.5);
        let left=Math.floor(b.x-1.5);
        function segment(to,alpha){
          if(to<=left)return;
          g.save();g.beginPath();g.rect(left,b.y-2,to-left,b.height+4);g.clip();
          g.globalAlpha*=alpha;drawBar();g.restore();left=to;
        }
        for(const [from,to] of h.faceBands){
          segment(from,1);
          segment(Math.min(right,to),.26);
        }
        segment(right,1);
      }`);
}
