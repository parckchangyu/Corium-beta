// CORIUM terrain material. The Unity height mesh, the painted district bed
// and the flat pick datum each have their own coordinates. Keep the rock
// strata and the growing surfaces in the former, cut the tile lips on the
// latter, and leave marks, occupation and the shadow map to the native pass.
function coriumBiomeSurface(stage,low=false){
  const mission=Math.max(0,Math.min(19,(stage|0)-1));
  const district=Math.floor(mission/5);
  const seed=((mission%5)*3.741+1.317).toFixed(3);
  // Match the sun elevation/azimuth pairs from FieldClimate.SetClimate.
  // Resolve this per stage at link time, never in the fragment loop.
  const [elevation,azimuth]=[
    [49,46],[55,48],[62,53],[51,55],[40,60],
    [52,49],[59,46],[65,42],[45,37],[39,40],
    [58,44],[60,39],[54,55],[47,61],[42,52],
    [57,44],[51,54],[59,48],[50,46],[42,39]
  ][mission].map(n=>n*Math.PI/180);
  const power=1.64*Math.cos(elevation);
  const sunlight=[Math.sin(azimuth),Math.cos(azimuth)].map(f=>(f*power).toFixed(4)).join(',');
  const coast=`
  // A tide-cut shelf lined in chalk. Thin, firm sand at low tide, long
  // olive blades on the sheltered side and salt pools at the water's edge.
  float grass=smoothstep(-.058,.085,raw.g-raw.r)
      *smoothstep(.042,.215,raw.g-raw.b);
  float shore=smoothstep(.022,.17,raw.b-raw.r);
  float tuft=vapour(vec2(s.x*13.8+3.1*curl,21.7*s.y+5.*curve));
  float stroke=${low?'tuft':'vapour(vec2(s.x*7.6+2.5*curve,36.6*s.y+4.*curl))'};
  float dune=smoothstep(.23,.78,.43*curve+.43*pick.y+.23*grit);
  ${low?'':'detail+=fine*reliefOf(.29*pocket+.228*grit+.106*tuft+grass*.094*stroke,grid);'}
  float salt=smoothstep(.23,.83,.42*grit+.41*(1.-grass)+.25*corner+.13*curl);
  float pool=knot*smoothstep(.51,.84,cseed.z)*smoothstep(1.93,4.26,limit);
  float chalk=.16+.47*salt+.33*dune;
  float cut=min(edge-.009-.04*pool,.67*(.81+.145*corner-.16*pool-along));
  cut+=.054*(grit-.52)+.041*(tuft-.5)+.038*relief+.029*(stroke-.46)*grass;
  float rise=.021+.065*chalk+.044*pool;
  float seat=cut-rise*nearSide;
  float toe=1.-smoothstep(-.007-aa,.013+aa,cut);
  float wall=smoothstep(-aa,aa,cut+.013)*(1.-smoothstep(-aa,aa,seat));
  float lip=ledge(seat,.015,.012,aa);
  float shadow=1.-smoothstep(.005,.082,seat);
  float warmth=clamp((broad-.26)*1.26+.24*(curve-.5)+.18*(pick.x-.5),0.,1.);
  vec3 turf=mix(vec3(.078,.338,.294),vec3(.751,.756,.296),warmth);
  turf=mix(turf,raw*vec3(.754,.968,.928)+vec3(.014,.041,.105),.38);
  vec3 shell=mix(vec3(.424,.416,.376),vec3(.891,.822,.661),smoothstep(.324,.847,broad));
  shell=mix(shell,raw*vec3(.964,.986,1.12),.36);
  vec3 top=mix(shell,turf,grass);
  top+=vec3(.123,.096,.051)*(.1+tuft*.61+.39*stroke-.54)*grass;
  top=mix(top,raw,.84*max(shore,smoothstep(.03,.21,raw.b-raw.g)));
  vec3 bank=mix(vec3(.168,.272,.201),shell*.68,salt);
  bank=mix(bank,mix(vec3(.035,.29,.311),vec3(.236,.732,.666),grit+.09*sin(19.*cut+t*1.8)),pool);
  top*=1.-shadow*(.06+.13*dune);
  top=mix(top,bank,toe*(.23+.28*dune+.45*pool));
  float stain=smoothstep(-.046,.01,seat);
  top=mix(top,shell*(.42+.18*key+.34*stain),wall*chalk);
  top+=vec3(.192,.152,.083)*ledge(seat,-.029,.006,aa)*chalk*wall;
  float grassLip=grass*ledge(seat,.062,.048,aa);
  top+=vec3(.198,.194,.076)*grassLip*(.31+stroke-.38*tuft)*(.51+.54*key);
  top+=vec3(.208,.185,.132)*lip*(.46+.62*key)*chalk;
  top+=vec3(.111,.133,.048)*grass*smoothstep(.65,.87,stroke)*dune;
  top+=vec3(.191,.199,.138)*pool*ledge(cut,-.033,.011,aa);
  top+=vec3(.082,.085,.038)*(pick.x-.5)*(.42+.58*dune);
  // Small bands of polished shingle collect where the sand gives way.
  vec2 beach=(joinUV+.32*(cseed.xy-.5))*vec2(1.,1.64);
  float debris=min(length(beach)-.057,length(beach-vec2(.085,-.082))-.026);
  float pebbles=(1.-grass)*smoothstep(.31,.76,cseed.x+grit*.17);
  float dome=1.-smoothstep(-.006,.008+aa,debris);
  top*=1.-.56*pebbles*(1.-smoothstep(.0,.047+aa,debris));
  top=mix(top,mix(vec3(.408,.348,.272),vec3(.991,.917,.747),smoothstep(-.03,.015,beach.y-.55*beach.x+.027*grit)),dome*pebbles);
  top+=vec3(.116,.145,.121)*wear*(stroke*stroke*stroke*stroke)*grass*fine;
  // Wind combs the turf into short clumps. The tips taper and cast a
  // soft-edged crease on the next row without animating the tile shape.
  ${low?'':`vec2 comb=vec2(7.1*s.x,9.43*s.y)+vec2(1.12*curve,.63*curl);
  vec2 blade=fract(comb)-.5;
  float frond=blade.y-.21*blade.x+.13*blade.x*blade.x;
  float spread=max(0.,.13-.74*blade.x*blade.x);
  float tuftMask=smoothstep(.33,.86,tuft*.66+.45*grit)*grass*fine;
  float leafAA=aa*4.;
  float trace=1.-smoothstep(.023,.089+leafAA,abs(frond)-spread);
  top+=vec3(.156,.192,.027)*trace*spread*7.*tuftMask*smoothstep(-.08,.16,frond);
  top*=1.-trace*.19*tuftMask*(1.-smoothstep(-.18,.04,frond));`}
  // Anchor a few tiny ivory flowers to the sheltered corners.
  vec2 bloom=joinUV-.319*(cseed.zx-.5);
  float petal=min(length(bloom),min(length(bloom-vec2(.068,-.034)),length(bloom+.067)));
  float lightBud=(1.-smoothstep(.011,.029+aa,petal))*smoothstep(.66,.89,cseed.z)*grass;
  top=mix(top,mix(vec3(.83,.512,.194),vec3(.992,.98,.793),smoothstep(.003,.016,petal)),lightBud);
  top+=weather*.32+vec3(.702,.85,.642)*detail;
  `;
  const quarry=`
  // Bedding planes continue across the run. A vein of oxidized copper is
  // visible only where the broken sandstone has sheared clear of it.
  float layer=s.y+.25*sin(1.8*s.x+3.3*curve)+.38*(curl-.49)+.125*(grit-.5);
  float flake=vapour(vec2(2.35*s.x,16.*layer));
  float split=${low?'curl':'vapour(vec2(3.8*s.x+2.8*curve,9.4*layer))'};
  float band=abs(fract(.22*layer+.176*curve+.132*operation)-.5);
  // Expose intermittent, split facets of a buried blue-green lode.
  // The narrow oxidised seam weathers more quickly than its host rock.
  float mineral=.14*grit+.52*curve+.2*split+.26*flake;
  float oxide=(1.-smoothstep(.021,.094,band))*smoothstep(.37,.86,mineral);
  float seam=ledge(band,.014+.017*flake,.006+.004*grit,aa*.46)*smoothstep(.4,.82,mineral);
  float inclusion=smoothstep(.27,.79,.22*grit+.63*split+.23*pick.z);
  oxide*=.43+.57*inclusion;
  ${low?'':'detail+=fine*reliefOf(.29*pocket+.229*grit+.128*flake+.152*split,grid);'}
  float sand=smoothstep(.4,.69,.32*pick.z+.23*curl+.55*broad);
  float chip=.42*gap.x+.87*gap.y-.146*(1.-corner);
  float ledgeWidth=.705*(.755+.217*corner-along);
  float notch=max(0.,.28-abs(local.y-.12+pick.x*.28)-gap.x*1.76);
  vec2 diagonal=mix(local.yx,local.xy,step(.51,pick.z));
  float fault=diagonal.y+diagonal.x*(.25+pick.y*.47)+.097*grit-.311;
  float splitDepth=smoothstep(.46,.77,pick.x)*smoothstep(.115,.376,along);
  float shear=abs(fault)*.86;
  float fragment=.51*splitDepth*smoothstep(.035,.126,fault);
  float cut=min(edge-.011-.266*notch*pick.y,min(ledgeWidth,chip));
  cut-=.256*splitDepth*max(0.,.133-shear);
  cut+=.048*(grit-.432)+.016*(flake-.34)+.037*relief;
  float exposed=smoothstep(.22,.81,.69*curve+.27*pick.x+.19*grit);
  float rise=.052+.076*exposed-.054*fragment;
  float seat=cut-rise*nearSide;
  float shade=1.-smoothstep(-.026,.096,seat);
  float sole=1.-smoothstep(-.014-aa,.013+aa,cut);
  float wall=smoothstep(-aa,aa,cut+.013)*(1.-smoothstep(-aa,aa,seat));
  float cap=ledge(seat,.021,.014,aa);
  vec3 clay=mix(vec3(.408,.219,.208),vec3(.89,.647,.379),smoothstep(.32,.89,broad));
  vec3 top=mix(clay,raw*vec3(.928,.951,1.054),.53);
  top+=vec3(.168,.127,.072)*(pick.z-.438);
  top+=vec3(.096,.061,.051)*(.69*flake+.31*split-.49);
  vec3 shale=mix(vec3(.201,.193,.225),vec3(.432,.423,.365),sand);
  top=mix(top,shale,oxide*.84);
  top*=1.-.26*oxide;
  top=mix(top,vec3(.136,.452,.397)+vec3(.146,.189,.216)*flake,.81*oxide*seam);
  top+=vec3(.091,.217,.224)*oxide*ledge(band,.023,.006,aa*.53)*smoothstep(.52,.78,grit+.29*split);
  // The two sides of a split break at different levels. Put an iron
  // shadow in the gap and pick out the exposed upper edge in sunlight.
  float breakage=(1.-smoothstep(.003,.031+aa,shear))*splitDepth;
  top*=1.-.21*fragment-.466*breakage;
  top+=vec3(.25,.162,.113)*ledge(fault,-.038,.008,aa)*splitDepth;
  top+=vec3(.221,.126,.063)*oxide*seam*wear;
  float striation=ledge(abs(flake-.52),.22,.047,aa*4.)*smoothstep(.49,.772,split+.19*grit);
  top+=vec3(.092,.063,.047)*striation*(1.-.83*oxide)*fine;
  top*=1.-(.087+.121*exposed)*shade;
  top=mix(top,vec3(.313,.173,.163)+vec3(.113,.078,.05)*flake,sole*(.32+.49*exposed));
  float stepLight=.28*flake+.17*split+.17*key+.44*smoothstep(-.068,.009,seat);
  vec3 sideFace=mix(vec3(.222,.092,.097),vec3(.617,.294,.167),stepLight);
  top=mix(top,sideFace,wall*(.57+.41*exposed));
  top+=vec3(.343,.253,.177)*cap*(.52+.51*key)*(.48+.52*exposed);
  top+=vec3(.236,.131,.083)*wall*ledge(seat,-.046+.023*flake,.008,aa)*(.27+.73*solid);
  top+=weather*.36+vec3(.901,.791,.631)*detail;
  `;
  const grove=`
  // Rounded moss cushions. Damp corners become quiet hollows where the
  // neighbouring roots meet. The same pool is shared by four tiles.
  float spill=sin(1.18*s.x+.41*s.y+.31*operation)+.41*sin(1.91*s.y+2.5*curve);
  float pool=smoothstep(.41,1.11,.843*mix(.32,cseed.y,knot)+.36*spill+.29*curve);
  vec2 pad=abs(local)+vec2(.016);
  float radius=.099+.167*corner+.233*pool;
  vec2 hump=max(vec2(0.),pad-.5+radius);
  float fern=vapour(vec2(9.8*s.x+2.3*curl,12.*s.y+1.7*curve));
  float moss=smoothstep(.18,.71,.31*fern+.47*curve+.38*pick.x);
  ${low?'':'detail+=fine*reliefOf(.275*pocket+.248*grit+.27*fern,grid);'}
  float cut=min(edge+.003,radius-length(hump))-.049*pool;
  cut+=.087*(grit-.47)+.053*(curl-.5)+.022*relief+.044*(fern-.48);
  float seat=cut-nearSide*(.029+.049*moss);
  float bank=1.-smoothstep(-.032,.09,seat);
  float cap=ledge(seat,.043,.029,aa);
  float depth=1.-smoothstep(-.052-aa,.007+aa,cut);
  vec3 shade=mix(vec3(.063,.185,.201),vec3(.121,.396,.217),smoothstep(.16,.573,broad));
  float sunny=smoothstep(.442,.793,.73*broad+.22*haze+.158*fern);
  vec3 cushion=mix(shade,vec3(.616,.733,.233),sunny);
  vec3 top=mix(cushion,raw*vec3(.518,.849,.737)+vec3(.028,.042,.097),.36);
  top*=.889+.182*pick.z+.116*(moss-.49);
  float ripple=sin(8.1*s.y+4.5*fern+1.87*t+sin(5.3*s.x+.71*t));
  vec3 water=mix(vec3(.043,.231,.273),vec3(.066,.721,.711),.31+.19*ripple+.29*fern);
  top=mix(top,vec3(.042,.122,.124),bank*(.28+.39*moss));
  float wet=pool*(.39*bank+.61*depth);
  float runner=ledge(cut,.021+.019*curl,.012,aa)*smoothstep(.41,.86,grit+.26*fern);
  float hollow=ledge(cut,-.052+.033*grit,.016,aa);
  water*=1.+.16*hollow-.11*fern;
  top=mix(top,vec3(.304,.261,.136)+.103*fern,runner*bank*.65);
  top+=vec3(.157,.161,.096)*runner*cap;
  top+=vec3(.073,.15,.043)*ledge(seat,.082,.036,aa)*(.29+.72*fern)*moss;
  top=mix(top,water,wet);
  top+=vec3(.156,.194,.067)*cap*(.43+.57*key)*moss;
  float glint=ledge(cut,-.039,.009,aa)*pool*smoothstep(.41,.87,ripple);
  top+=vec3(.149,.372,.372)*glint;
  top=mix(top,raw,.82*smoothstep(.009,.21,raw.b-raw.g));
  top+=weather*.31+vec3(.72,.851,.641)*detail;
  // Fern rosettes grow at the join, below the unit and effect layer.
  vec2 sprig=joinUV+(cseed.xz-.5)*.333;
  vec2 axis=cseed.yz-vec2(.4142,.5311);
  axis*=inversesqrt(max(.0001,dot(axis,axis)));
  vec2 leaflet=vec2(dot(sprig,axis),dot(sprig,vec2(-axis.y,axis.x)));
  float leafLength=.094+.122*corner;
  float stem=dot(leaflet,leaflet);
  float undergrowth=smoothstep(.51,.88,cseed.x+.179*curl);
  float footprint=(1.-smoothstep(.34,1.64,stem/(leafLength*leafLength)))*undergrowth;
  // Vary age, spread and orientation inside each whorl. Fold the three
  // petals into a common frame for the central vein and the shaded plane.
  vec2 other=mat2(-.23,.973,-.973,-.23)*leaflet;
  vec2 third=mat2(-.713,-.701,.701,-.713)*leaflet;
  vec2 leaf=leaflet.x>other.x?leaflet:other;
  float age=leaflet.x>other.x?.873:1.264+.32*cseed.z;
  age=leaf.x>third.x?age:1.04+.603*cseed.y;
  leaf=leaf.x>third.x?leaf:third;
  vec2 spine=leaf*age/leafLength;
  float width=(.162+.182*cseed.y)*max(0.,1.-4.*(spine.x-.51)*(spine.x-.51));
  float folded=spine.y-.124*spine.x*spine.x;
  float foliage=1.-smoothstep(-.01,.014+aa,(abs(folded)-width)*leafLength);
  float underside=smoothstep(-.021,.043,folded);
  float sun=.059+.25*underside+.31*spine.x+.28*grit+.18*wear+.163*cseed.y;
  sun=mix(sun,sun*.62,wet);
  vec3 pigment=mix(vec3(.052,.286,.203),vec3(.622,.834,.279),sun);
  top*=1.-.47*footprint;
  top=mix(top,pigment,foliage*footprint);
  top+=vec3(.115,.128,.061)*foliage*footprint*ledge(folded*leafLength,.0,.006,aa)*fine;
  float bud=footprint*smoothstep(.43,.84,cseed.y)*(1.-smoothstep(.013,.041+aa,length(leaflet)));
  top=mix(top,mix(vec3(.893,.353,.414),vec3(.998,.841,.651),smoothstep(-.024,.023,sprig.y)),bud);
  `;
  const core=`
  // Broken columns of volcanic glass. The rock stays still. Heat and
  // reflected fire move in the exposed crack, never across its rim.
  float pressure=smoothstep(.27,.76,.59*curve+.31*curl+.2*grit);
  float strip=vapour(vec2(13.8*s.x+1.25*curl,5.51*s.y+2.12*curve));
  vec2 cleave=mix(local.xy,local.yx,step(.5,pick.z));
  float fault=cleave.x-cleave.y*(.23+pick.x*.54)-.067-.145*curl+.051*(strip-.53);
  float split=abs(fault);
  float scar=(1.-smoothstep(.004,.018+aa,split))*smoothstep(.07,.48,abs(cleave.y));
  ${low?'':'detail+=fine*reliefOf(.241*pocket+.179*grit+.069*strip,grid);'}
  float gapCut=.719*(.749+.214*corner-along);
  float fracture=.056*(grit-.51)+.046*(curl-.53)+.028*relief+.026*(strip-.49);
  float cornerCut=.86*gap.x+.52*gap.y-.111*(1.-corner);
  float cut=min(edge-.005-.016*pressure,min(gapCut,cornerCut))+fracture-.052*scar;
  float seat=cut-nearSide*(.047+.052*pick.z);
  float socket=1.-smoothstep(-.014-aa,.01+aa,cut);
  float rimLight=ledge(seat,.021,.014,aa);
  float shatter=ledge(fault,-.029,.009,aa);
  float facet=smoothstep(.54,.709,along+.094*curl);
  float basalt=max(.0,fract(.51*cleave.y+.22*strip+.41*curl+.06)-.71);
  float face=smoothstep(.021,.081,basalt)*solid;
  float flank=smoothstep(-aa,aa,cut+.013)*(1.-smoothstep(-aa,aa,seat));
  vec3 slate=mix(vec3(.153,.156,.236),vec3(.566,.528,.566),smoothstep(.233,.672,broad));
  vec3 top=mix(slate,raw*vec3(.871,.919,1.026),.481);
  top+=vec3(.126,.094,.132)*(pick.y-.453);
  top+=vec3(.112,.101,.155)*facet*key;
  top+=vec3(.088,.071,.102)*(strip-.5);
  top+=vec3(.062,.073,.091)*face*(.24+.43*wear+.26*solid);
  top*=1.-.409*(1.-smoothstep(-.008,.095,seat))-.31*scar;
  vec3 ember=vec3(.98,.267,.018);
  vec3 fissure=vec3(.067,.031,.083);
  float current=sin(s.y*1.8+curl+1.19*t);
  // Geothermal currents take the path of least resistance. At a joint
  // one fracture takes the extra flow and its cross seam cools to glass.
  float vent=smoothstep(.58,.97,pressure*.44+.54*curl+.42*grit-.19);
  float pull=smoothstep(.25,.68,curve+.21*(strip-.5));
  float stream=mix(1.-pull,pull,smoothstep(-.08,.08,gap.y-gap.x));
  float heat=vent*(.82+.263*current+.17*grit)*(.47+.69*stream);
  heat*=1.-.58*knot*smoothstep(.12,.78,corner);
  // Cooling fractures bridge the gaps on a larger scale than one cell.
  float currentLine=s.y-.372*s.x+.148*grit+.062*strip+.427*curl+.621*curve+.13*operation;
  float lava=abs(fract(.33*currentLine)-.5);
  float tongue=(1.-smoothstep(.001,.01+aa*.38,lava))*smoothstep(.371,.84,pressure+.23*grit);
  float fractureLight=(1.-smoothstep(.012,.032,lava))*tongue;
  top*=1.-.31*tongue;
  top+=vec3(.473,.126,.049)*fractureLight*(.3+.88*vent);
  top+=vec3(.389,.144,.032)*ledge(lava,.01,.004,.41*aa)*tongue*fine;
  top=mix(top,fissure,socket*.788);
  top=mix(top,vec3(.063,.067,.148)+vec3(.115,.083,.102)*strip,flank*.61);
  top+=vec3(.241,.172,.115)*flank*ledge(seat,-.037,.009,aa)*(heat+.36*solid);
  top+=vec3(.143,.142,.179)*rimLight*(.56+.82*key)*(.34+.66*solid);
  top+=vec3(.14,.116,.137)*shatter*pressure*smoothstep(.07,.48,abs(cleave.y));
  top+=ember*heat*(.66*socket+.41*rimLight+.75*scar+.052);
  top+=vec3(.85,.478,.072)*socket*smoothstep(.63,.99,heat);
  top+=vec3(.24,.047,.016)*smoothstep(.0,.89,heat)*(1.-smoothstep(.02,.22,cut));
  top=mix(top,land,smoothstep(.032,.29,raw.r-raw.b));
  top+=weather*.34+vec3(.862,.845,1.)*detail;
  `;
  return `
float ledge(float d,float centre,float halfWidth,float softness){
  return 1.-smoothstep(halfWidth-softness,halfWidth+softness,abs(d-centre));
}
vec3 terrainSeed(vec2 site){
  vec3 k=fract(site.xyx*vec3(.1223,.1079,.1687));
  k+=dot(k,k.yzx+19.19);
  return fract((k.xxy+k.yzz)*k.zyx);
}
// Differentiate only continuous height fields. The inverse grid Jacobian
// keeps highlights tied to the district sun at any camera zoom or bearing.
${low?'':`float reliefOf(float height,vec2 grid){
  vec2 dx=dFdx(grid),dy=dFdy(grid);
  float det=dx.x*dy.y-dx.y*dy.x;
  vec2 slope=dFdx(height)*vec2(dy.y,-dy.x)+dFdy(height)*vec2(-dx.y,dx.x);
  vec2 axis=vec2(${sunlight})*vec2(1.,-1.);
  return clamp(dot(slope,axis)*sign(det)*.032/max(.000001,abs(det)),-.105,.097);
}`}
vec3 districtStone(vec2 p,vec3 land,float wear,float relief,float t,float haze,vec2 uv,vec3 raw){
  const float operation=${seed};
  vec2 grid=vs_TEXCOORD4.xy;
  vec2 extent=abs(grid);
  float limit=max(extent.x,extent.y);
  vec2 cell=floor(grid);
  vec2 local=fract(grid)-.5;
  vec2 gap=.5-abs(local);
  float along=abs(local.x)+abs(local.y);
  float edge=min(gap.x,gap.y);
  vec3 pick=terrainSeed(cell+operation);
  vec3 cseed=terrainSeed(floor(grid+.5)+operation*1.3);
  // Share the same erosion seed on each side of a corner. Carry it only
  // as far as the shoulder so there is no discontinuity down a tile.
  vec2 joinUV=fract(grid+.5)-.5;
  float knot=1.-smoothstep(.18,.465,max(gap.x,gap.y));
  float corner=mix(.51,cseed.x,knot);
  vec2 side=mix(vec2(0.,sign(local.y)),vec2(-sign(local.x),0.),smoothstep(-.068,.068,gap.y-gap.x));
  float key=dot(side,vec2(${sunlight}));
  float nearSide=max(0.,dot(side*vec2(-1.,1.),_Bearing.zw));
  float aa=clamp(max(fwidth(grid.x),fwidth(grid.y))*.48,.003,.031);
  // As the camera pulls back, roll off only subpixel grain. Chips,
  // stratification and major colour changes stay in place.
  float fine=1.-.63*smoothstep(.009,.028,aa);
  vec2 place=(uv-.5)*15.;
  vec2 s=mat2(.862,.507,-.507,.862)*place;
  float curve=vapour(s*vec2(.58,.72)+operation);
  float curl=vapour(s*vec2(1.48,2.2)+vec2(.67*curve,operation));
  float grit=vapour(s*vec2(6.7,7.84)+vec2(curl,curve));
  float solid=smoothstep(.19,.7,.55*grit+.41*curl+.12*pick.z);
  const vec3 luma=vec3(.239,.657,.104);
  float broad=dot(textureLod(coriumBed,uv,3.35).rgb,luma);
  float value=dot(raw,luma);
  float pocket=clamp(value-broad,-.146,.137);
  float grain=${low?'pocket*.52':'clamp(value-dot(textureLod(coriumBed,uv,1.55).rgb,luma),-.12,.12)'};
  float detail=${low?'.52*pocket+.48*grain+.38*relief':'.43*pocket+.41*grain+.23*relief'};
  vec3 weather=clamp(land-raw,vec3(-.184),vec3(.183));
  ${[coast,quarry,grove,core][district]}
  float shelf=1.-smoothstep(4.82,5.3,max(limit,max(abs(p.x),abs(p.y))));
  return mix(land,clamp(top,.023,.969),shelf);
}`;
}
