// The four unmodified, 448px token masters share a silhouette within each
// faction. Work in their original coordinates, never on top of the bust.
// The paint servers live inside standalone SVG images. A dragged copy can
// never resolve a gradient from its neighbour, even in a different dialog.
const silver=['#53667d','#f8ffff','#9daec4','#445776','#e3f4ff','#ffffff','#7a90a8','#27394f','#b9d1e6','#ffffff','#677d9a'];
const prism=['#4675ec','#4affef','#9bfff2','#4eb0fa','#8753ff','#ff87e2','#ffe89c','#63ffdd','#4c9fff','#dc70ff','#55efff'];
const gold=['#75441c','#f7bf5d','#fffbd6','#bf701d','#6a3514','#ffd874','#eead3f','#ffec98','#9d4811','#5d2e0b','#f5ba4b','#fff9cb','#d6842e','#854711','#ffdb74'];
// Order follows EliteGrowth.ranks. Each rank has its own cut as well as
// a different alloy, so rarity can still be read when motion is off.
const alloys=[
  null,
  {colors:silver,ink:'#0e2037',gem:'#a9c7df'},
  {colors:['#153677','#0e9bff','#88fdff','#efffff','#008eff','#162f87','#48dfff','#007bd8','#dfffff','#1493fc','#03378d'],ink:'#00183b',gem:'#53eaff'},
  {colors:['#7234e5','#f1d2ff','#ac65ff','#4512bd','#bf92ff','#fb99ff','#7d2afb','#5323af','#fcc6ff','#9f69ff','#4c0e8c'],ink:'#1a0838',gem:'#ee95ff'},
  {colors:prism,ink:'#1d103e',gem:'#65ffff'},
  {colors:['#fd411a','#ffba24','#fffed5','#ff7220','#ac0524','#ff6632','#ffe293','#ff4700','#a20036','#ff7735','#ffe8bd'],ink:'#380922',gem:'#ff3028'},
  {colors:['#021941','#76ffff','#c4fff7','#18fff0','#2864c9','#a29bff','#edfff9','#3dffe8','#0862ab','#86fbff','#49369a'],ink:'#040d32',gem:'#adfff1'}
];
function ramp(id,colors,x=318,y=415){
  return '<linearGradient gradientUnits="userSpaceOnUse" x1="60" y1="25" x2="'+x+'" y2="'+y+'" id="'+id+'">'+
    colors.map((color,i)=>'<stop offset="'+Math.round(i*100/(colors.length-1))+'%" stop-color="'+color+'"/>').join('')+'</linearGradient>';
}
const path=(d,color,w=0,more='')=>'<path d="'+d+'" '+(w?'fill="none" stroke="'+color+'" stroke-width="'+w+'"':'fill="'+color+'"')+more+'/>';
const mirror=body=>body+'<g transform="translate(448 0) scale(-1 1)">'+body+'</g>';
const spin=(body,n,start=0)=>Array.from({length:n},(_,i)=>'<g transform="rotate('+(start+i*360/n)+' 224 224)">'+body+'</g>').join('');
const dash=spacing=>' stroke-dasharray="'+spacing+'"';
const metal='url(#m)',edge='url(#e)';
// Fine parallel cuts on the rim catch a different light from the main bevel.
const grain='<pattern id="grain" width="9" height="9" patternTransform="rotate(27)" patternUnits="userSpaceOnUse">'+
  path('M0 1H9M0 6H9','#371019',.9,' opacity=".26"')+path('M0 2H9M0 7H9','#fffdf2',.8,' opacity=".35"')+'</pattern>';
const jewel=(x,y,r,col,ink)=>{
  const d='M0 -10 8 0 0 10 -8 0Z';
  return '<g transform="translate('+x+' '+y+') scale('+r/10+')">'+path(d,ink,7)+path(d,'#fff1b6',3)+path(d,col)+
    path('M0 -10 0 0 -8 0Z','#fff',0, ' opacity=".85"')+path('M0 0 8 0 0 10Z',ink,0,' opacity=".65"')+'</g>';
};
const point=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/10+')">'+
  path('M0 -12 2 -3 10 0 2 3 0 12 -2 3 -10 0 -2 -3Z','#fff')+'</g>';

function strike(faction,rank){
  const etched=rank>=4;
  const {colors,ink,gem:jewelTone}=alloys[rank];
  const gleam=rank===5?'#fff1b6':etched?'#c9fffd':'#f6ffff';
  const inlay='url(#g)';
  const filigree=rank===6?silver:gold;
  const parts=[],light=[];
  // A dark recess, a polished lip and one narrow reflection channel.
  function band(d,width,margin=4){
    width+=[0,0,1.5,3,0,2.25,3][rank];
    parts.push(path(d,ink,width+margin+2),path(d,etched?inlay:edge,width+margin-1),path(d,ink,width+2),
      path(d,metal,width),path(d,gleam,width-3,' opacity=".82"'),path(d,edge,width-5),
      path(d,metal,width-7),path(d,'url(#grain)',width-4));
    if(rank===2)parts.push(path(d,gleam,2,dash('14 5 2 5')));
    if(rank===3)parts.push(path(d,ink,3,dash('10 6 2 6')),path(d,gleam,1.5,dash('6 18')));
    if(rank===5)parts.push(path(d,gleam,3,dash('28 7 8 7')));
    if(rank===6)parts.push(path(d,'#0b2157',6,dash('8 6')),path(d,'#cdfff6',2,dash('3 3 3 5')));
    light.push(path(d,'white',width-(etched?8:4)));
  }
  function line(d,w=3){
    parts.push(path(d,ink,w+4),path(d,edge,w));
    light.push(path(d,'white',w));
  }
  function channel(d,w=3){
    parts.push('<g transform="translate(0 1.6)">'+path(d,gleam,w+1)+'</g>',path(d,ink,w));
  }
  if(faction==='union'){
    // Interrupted at the lanyard eye. Shoulder blocks and vents follow the
    // bevel of the existing dog tag, with a deeper die for the command wings.
    band('M139 103 115 128V350L156 393H292L332 351V129L294 93H185',etched?16:13);
    line('M188 105H289L319 135V168M319 300V347L287 381H260M188 381H160L128 347V302M128 167V135L139 123');
    if(etched){
      parts.push(mirror(path('M103 173 115 180 130 173V272L116 284 103 276Z',ink)));
      const chevron='M104 184 116 193 128 184V193L116 203 104 193Z';
      for(let j=0;j<4;j++)parts.push(mirror('<g transform="translate(0 '+(j*21)+')">'+path(chevron,inlay)+'</g>'));
      parts.push(path('M176 380H272L258 402H190Z',ink),mirror(path('M181 384H206L217 395H195ZM192 397H213L217 401H196Z',inlay)),jewel(224,392,10,jewelTone,ink));
      channel('M190 94H284M115 139V162M333 140V162');
      parts.push(mirror(point(115,148,11)),point(267,392,9));
    }else{
      parts.push(mirror(path('M104 181 115 171 125 181V265L115 274 104 265Z',ink)));
      for(let j=0;j<5;j++){
        const d='M108 '+(187+j*17)+'l14 -7v9l-14 7Z';
        parts.push(mirror(path(d,j===2?gleam:metal)));
      }
      channel('M181 393H267',4);
      parts.push(mirror(path('M139 333 151 345V360L139 348Z',edge)));
    }
    parts.push(path('M205 94H253',ink,6),path('M211 94H247',gleam,2));
  }else if(faction==='black_comet'){
    const circle=r=>'M224 '+(224-r)+'a'+r+' '+r+' 0 1 1 0 '+(2*r)+'a'+r+' '+r+' 0 1 1 0 -'+(2*r)+'Z';
    band(circle(173),etched?34:23);
    line(circle(146),4);
    if(etched){
      // Recessed teeth and a repeated compass mark inside a coin edge.
      channel(circle(188),3);channel(circle(158),3);
      const chevrons='M232 45 247 52 230 58M254 49 270 57 252 61M276 53 291 64 274 68';
      const ticks='<g transform="translate(0 1.4)">'+path(chevrons,inlay,7)+'</g>'+path(chevrons,ink,4);
      parts.push(spin(ticks,12),spin(jewel(224,51,10,jewelTone,ink),6),spin(point(224,51,9),6,30));
    }else{
      parts.push(path(circle(173),ink,12,dash('2 7 2 7 2 25.29')));
      parts.push(path(circle(155),gleam,2,dash('13 8 3 8')));
      parts.push(spin(jewel(224,51,9,jewelTone,ink),6,30));
    }
  }else if(faction==='astra'){
    // Follow the leaf's two main ribs. They meet at the petiole, not across
    // the character. Fine veins fork off the polished edge.
    band('M221 360Q216 322 154 309Q83 293 57 231Q51 173 118 118L186 61 230 23 277 68Q361 133 383 199Q403 261 328 293Q291 309 269 313Q231 322 221 360Z',etched?16:12,3);
    line('M218 371Q211 352 181 345L123 327M223 369Q239 345 277 339L325 319M230 27 228 74',3.6);
    const veins='M74 182 109 164 113 128M98 248 73 232 58 200M137 292 117 269 111 251M161 306 131 310 104 299M173 91 183 68M274 92 268 63M350 148 340 181 377 189M355 276 355 251 373 230M310 302 343 306 364 293M266 315 285 294 312 286';
    line(veins,etched?5:3);
    if(etched){
      const cuts='M66 208Q85 205 100 216Q84 218 66 208ZM159 316Q132 323 119 318Q128 313 159 316ZM310 110Q296 112 283 125Q303 120 310 110ZM365 196Q341 204 340 222Q358 209 365 196Z';
      parts.push(path(cuts,ink,5),path(cuts,inlay),jewel(222,351,15,jewelTone,ink),jewel(230,43,11,jewelTone,ink));
      channel('M66 185Q87 143 139 110M319 109Q355 139 372 177M221 332V349',2.5);
      parts.push(point(100,133,12),point(371,172,11));
    }
  }else if(faction==='monarch'){
    band('M224 30Q163 63 58 75L67 222Q75 330 224 421Q370 334 381 222L390 75Q285 63 224 30Z',etched?20:15);
    line('M80 100Q156 90 224 53Q290 88 368 100M76 124 86 222Q94 309 164 353M372 124 362 222Q354 309 284 353M178 370 224 401 270 370',3.6);
    if(etched){
      channel('M63 120 69 219Q77 311 191 397M385 120 379 219Q371 311 257 397M86 72Q164 60 199 42M362 72Q284 60 249 42');
      const knot='M93 134C123 149 86 163 102 182S123 207 111 224 127 262 127 262M99 134C79 153 118 167 108 181S96 205 116 220 111 248 127 262';
      parts.push(mirror(path(knot,ink,9)+path(knot,inlay,5)+path(knot,gleam,1.3)),jewel(224,40,15,rank===4?'#ff3a42':jewelTone,ink),jewel(224,373,16,rank===4?'#ff3a42':jewelTone,ink));
      parts.push(mirror(point(68,198,12)),point(215,417,10));
    }else{
      parts.push(mirror(path('M89 125 103 136 95 151ZM94 164 108 176 100 190ZM99 202 114 214 107 229Z',metal)));
      parts.push(jewel(224,38,12,jewelTone,ink));
    }
  }
  // A crystal, three-point crown, sunburst and infinity knot follow the
  // bottom of the actual frame; the legendary die keeps its winged gem.
  if(rank!==1&&rank!==4){
    const [x,y,s]=({union:[224,391,.72],black_comet:[224,396,1],astra:[221,353,.9],monarch:[224,377,1]})[faction];
    const body=[];
    if(rank===2){
      const facet='M-40 -6 -13 -9 -6 0 -21 6Z M40 -6 13 -9 6 0 21 6Z';
      body.push(path(facet,ink,6),path(facet,metal),jewel(0,0,13,jewelTone,ink));
    }else if(rank===3){
      const crown='M-38 -13 -15 -6 0 -18 15 -6 38 -13 24 9 0 15 -24 9Z';
      body.push(path(crown,ink,7),path(crown,metal),path(crown,'#f3caff',2),jewel(0,0,13,jewelTone,ink),point(-22,-1,8),point(22,-1,8));
    }else if(rank===5){
      const sun='M-57 -12 -22 -9 -28 -20 -9 -11 0 -23 9 -11 28 -20 22 -9 57 -12 30 0 46 0 16 13 0 22 -16 13 -46 0 -30 0Z';
      body.push(path(sun,ink,7),path(sun,inlay),path(sun,'#fff2c2',1.8),jewel(0,0,16,jewelTone,ink),point(0,0,10));
    }else{
      const loop='M0 0C-13 -15 -30 -19 -31 -1S-13 14 0 0 31 -20 31 -1 13 15 0 0Z';
      body.push(path('M0 -27 20 0 0 22 -20 0Z',ink),path(loop,ink,18),path(loop,metal,11),path(loop,'#edfffb',4),point(-31,-8,9),point(31,7,8));
    }
    parts.push('<g transform="translate('+x+' '+y+') scale('+s+')">'+body.join('')+'</g>');
  }
  return {plate:'<defs>'+ramp('m',colors)+ramp('e',[...colors].reverse(),375,189)+(etched?ramp('g',filigree,296,362):'')+grain+'</defs>'+parts.join(''),light:light.join('')};
}

function image(content){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 448" width="448" height="448" stroke-linejoin="round">'+content+'</svg>';
  return 'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
}
export function finishStyles(){
  let out='';
  for(const name of ['union','black_comet','astra','monarch'])for(let rank=1;rank<alloys.length;rank++){
    const {plate,light}=strike(name,rank);
    out+='.tokenFront[data-material="'+name+'"][data-coat="'+rank+'"]>.tokenInlay{--stamp:'+image(plate)+';--track:'+image(light)+'}\n';
  }
  return out;
}
