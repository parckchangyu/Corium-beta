// Classic loader is available synchronously before Expedition.
(()=>{let generation=0,api=null;const src=new URL('elite-dossier-viewer.js',document.currentScript.src);
src.search=new URL(document.currentScript.src).search;
const load=()=>import(src.href);
globalThis.EliteDossier={close(){generation++;api?.close()},async mount(host,id){const n=++generation;api?.close();try{const m=await load();if(n!==generation||!host?.isConnected)return;api=m;await m.mount(host,id)}catch(e){if(n===generation&&host?.isConnected){host.dataset.modelState='failed';host.querySelector('[data-model-status]').textContent='3D 모델 불러오기 실패';console.warn(e)}}}};
})();