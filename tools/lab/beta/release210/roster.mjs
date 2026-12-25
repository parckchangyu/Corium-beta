import assert from 'node:assert/strict';
export function alignStudy(read,write){
  // The assembled season already contains both lists. Only the public
  // simulator should follow the live starter decks. No archived saves change.
  const file='campaign-study.js';
  let worker=read(file);
  for(const [old,next] of [
    ['const SeasonRoutes=TrainingRoutes;','const SeasonRoutes=FieldRoutes;'],
    ['launch({environmentSeed:options.seed,','launch({campaignMission:options.campaignDifficulty===true,environmentSeed:options.seed,']
  ]){
    assert.equal(worker.split(old).length,2,'study source drift: '+old);
    worker=worker.replace(old,next);
  }
  write(file,worker);
}
