import {inlay} from './ground-inlay.mjs';

self.onmessage=({data:stage})=>{
  const bytes=inlay(stage);
  self.postMessage(bytes,[bytes.buffer]);
};
