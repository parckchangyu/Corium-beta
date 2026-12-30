// The native compiler release and the player update number are independent.
// Repacking the same content, or finishing the campaign and stage halves
// of one source commit, must never count as a second player update.
export function releaseVersion(previous,stamp,source,base='2.000'){
  if(!/^[a-f0-9]{18}$/.test(stamp))throw Error('Invalid release fingerprint');
  if(source&&!/^[a-f0-9]{40}$/.test(source))throw Error('Invalid delivery source');
  const last=previous?.version??base;
  if(!/^[1-9]\d*\.\d{3}$/.test(last)||previous&&!/^[a-f0-9]{18}$/.test(previous.release))
    throw Error('Invalid previous player release');
  if(previous?.release===stamp||source&&source===previous?.delivery)return last;
  const [major,patch]=last.split('.').map(Number);
  const n=major*1000+patch+1;
  if(!Number.isSafeInteger(n))throw Error('Player version overflow');
  return Math.floor(n/1000)+'.'+String(n%1000).padStart(3,'0');
}
