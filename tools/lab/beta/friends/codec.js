// Client-side only. No executable input, constructors or dynamic property
// assignment from the wire. Allocate first, then resolve forward references.
globalThis.FriendCodec=Object.freeze({
  decode(snapshot){
    const fail=()=>{throw new TypeError('Invalid friendly battle snapshot')};
    if(snapshot?.v!==1||!Array.isArray(snapshot.nodes)||snapshot.nodes[0]?.[0]!=='o')fail();
    const rows=snapshot.nodes;
    const nodes=rows.map(([kind])=>{
      switch(kind){
        case 'o':return {};
        case 'm':return new Map();
        case 's':return new Set();
        case 'a':return [];
        default:fail();
      }
    });
    function read(value){
      if(value===null||typeof value!=='object')return value;
      if(!Array.isArray(value)||value.length!==1)fail();
      const ref=value[0];
      switch(ref){
        case 'u':return undefined;
        case 'nan':return NaN;
        case 'inf':return Infinity;
        case '-inf':return -Infinity;
      }
      if(!Number.isInteger(ref)||ref<0||ref>=nodes.length)fail();
      return nodes[ref];
    }
    rows.forEach(([kind,data],i)=>{
      const target=nodes[i];
      if(kind==='o'){
        for(const [key,val] of Object.entries(data)){
          Object.defineProperty(target,key,{value:read(val),writable:true,enumerable:true,configurable:true});
        }
      }else if(kind==='m'){
        for(const [a,b] of data)target.set(read(a),read(b));
      }else if(kind==='s'){
        for(const item of data)target.add(read(item));
      }else{
        for(const item of data)target.push(read(item));
      }
    });
    return nodes[0];
  }
});
