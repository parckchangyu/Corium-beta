import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const code=readFileSync(new URL('field.js',import.meta.url),'utf8');
const outcome=vm.runInNewContext(code.replace('return {receive,result,','return {outcome,receive,result,')+
  ';FriendField.outcome',{document:{addEventListener(){}}});
test('The public result distinguishes all six engine endings and voluntary exits',()=>{
  for(const [reason,word] of [['carrier-destroyed','격침'],['both-carriers-lost','동시 격침'],
    ['ore-goal','목표 달성'],['simultaneous-equal-goal','동시 달성'],
    ['round-score','판정'],['round-score-tie','동점']]){
    assert.ok(outcome(0,'battle',reason).includes(word));
  }
  assert.equal(outcome(0,'battle','carrier-destroyed'),'적 캐리어 격침');
  assert.equal(outcome(1,'battle','carrier-destroyed'),'아군 캐리어 격침');
  assert.equal(outcome(1,'battle','ore-goal'),'상대 코리움 목표 달성');
  assert.equal(outcome(0,'surrender','ore-goal'),'기권으로 종료');
});
