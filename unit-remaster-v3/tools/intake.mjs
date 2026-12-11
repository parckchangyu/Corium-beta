import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, readFile, rm, stat, writeFile, mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {validId} from '../../tools/art/elite-glb-registry.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const branch = 'art/unit-remaster-v3';
const prefix = 'unit-remaster-v3';
const ledger = prefix + '/manifests/production.json';
const limit = 100 * 1024 * 1024;
const groups = {union: 'UNION', astra: 'ASTRA', black_comet: 'BLACKCOMET'};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const git = (cwd, ...args) => execFileSync('git', args, {cwd, maxBuffer: limit + 1024, stdio: ['ignore', 'pipe', 'pipe']});
const readLedger = async base => JSON.parse(await readFile(path.join(base, ledger), 'utf8'));

function statusPage(data) {
  const approved = data.units.filter(u => u.concept.approvedGenerationId).length;
  const uploaded = data.units.filter(u => u.model.githubUploaded).length;
  const rows = data.units.map(u => '| ' + [u.id, u.name, u.state, u.concept.approvedGenerationId || '—', u.model.generationId || '—'].join(' | ') + ' |');
  return ['# 유닛 V3 제작 현황', '', '전체 ' + data.units.length + '종 · 원화 승인 ' + approved + '종 · GLB 업로드 ' + uploaded + '종', '',
    '| ID | 이름 | 제작 상태 | 승인 원화 ID | 3D 생성 ID |', '|---|---|---|---|---|', ...rows, ''].join('\n');
}

function checkApprovedProportion(unit, proportion) {
  assert.equal(proportion.target, 5);
  assert.equal(proportion.tolerance, 0.1);
  const review = unit.concept.review;
  const {crown, chin, sole} = review?.landmarksY ?? {};
  assert([crown, chin, sole].every(Number.isFinite) && crown < chin && chin < sole,
    unit.id + ': record anatomical crown, chin and sole on the same vertical scale');
  const heads = (sole - crown) / (chin - crown);
  assert(heads >= proportion.target - proportion.tolerance && heads <= proportion.target + proportion.tolerance && review.proportionWithinTolerance === true,
    unit.id + ': approved V3 artwork must meet the five-head specification');
}

async function check(base) {
  const data = await readLedger(base);
  const matrix = JSON.parse(await readFile(path.join(base, prefix, 'manifests/design-matrix.json'), 'utf8'));
  const rosterSource = await readFile(path.join(base, 'dist/territos/captains.js'), 'utf8');
  const roster = JSON.parse(rosterSource.slice(rosterSource.indexOf('['), rosterSource.indexOf('];') + 1));
  assert.equal(data.proportion.target, 5);
  assert.equal(data.units.length, 60);
  assert.equal(new Set(data.units.map(u => u.id)).size, 60);
  assert.deepEqual(matrix.units.map(u => u.id), data.units.map(u => u.id));
  for (const [index, unit] of data.units.entries()) {
    const game = roster.find(r => r.id === unit.id);
    const art = matrix.units[index];
    assert(validId(unit.id) && game && art.v3Design?.trim());
    assert.equal(unit.name, game.name);
    assert.deepEqual([art.name, unit.faction, art.role, art.range], [game.name, game.faction, game.role, game.rng]);
    if (unit.concept.approvedGenerationId) {
      assert.equal(unit.concept.generationId, unit.concept.approvedGenerationId);
      assert(unit.concept.approvedAt);
      checkApprovedProportion(unit, data.proportion);
    }
    if (unit.model.generationId) {
      assert(unit.concept.approvedGenerationId);
      assert.equal(unit.model.sourceGenerationId, unit.concept.approvedGenerationId);
    }
    if (unit.model.githubUploaded) {
      const bytes = await readFile(path.join(base, unit.model.path));
      assert.equal(bytes.length, unit.model.bytes);
      assert.equal(hash(bytes), unit.model.sha256);
    }
  }
  return data;
}

// Intake preserves source geometry. The runtime triangle budget applies after optimization.
function checkSource(bytes) {
  assert(bytes.length >= 28 && bytes.toString('ascii', 0, 4) === 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  let offset = 12;
  let document;
  let binaryLength;
  while (offset < bytes.length) {
    assert(offset + 8 <= bytes.length);
    const length = bytes.readUInt32LE(offset);
    const type = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    assert(length % 4 === 0 && start + length <= bytes.length);
    if (!document) {
      assert.equal(type, 0x4e4f534a);
      document = JSON.parse(bytes.toString('utf8', start, start + length));
    } else if (type === 0x004e4942) {
      assert.equal(binaryLength, undefined);
      binaryLength = length;
    }
    offset = start + length;
  }
  assert(document.asset?.version === '2.0' && document.meshes?.length && document.scenes?.length);
  const buffers = document.buffers;
  assert(buffers?.length === 1 && !buffers[0].uri && buffers[0].byteLength > 0);
  assert(binaryLength >= buffers[0].byteLength && binaryLength - buffers[0].byteLength < 4);
  assert((document.images || []).every(i => !i.uri && Number.isInteger(i.bufferView)));
}

async function inputBytes(file) {
  if (file !== '-') {
    assert((await stat(file)).size <= limit, 'Original exceeds regular Git file limit');
    return readFile(file);
  }
  const parts = [];
  for await (const chunk of process.stdin) parts.push(chunk);
  const source = new URL(Buffer.concat(parts).toString('utf8').trim());
  assert.equal(source.protocol, 'https:');
  const response = await fetch(source, {signal: AbortSignal.timeout(300000)});
  assert(response.ok && response.body, 'Download failed. Refresh the Artlist download and retry.');
  let size = 0;
  const chunks = [];
  for await (const chunk of response.body) {
    size += chunk.length;
    assert(size <= limit, 'Original exceeds regular Git file limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

async function upload(id, generationId, input) {
  assert(validId(id) && generationId && input, 'upload UNIT MODEL_GENERATION LOCAL_GLB (or - for a signed URL on stdin)');
  const temp = await mkdtemp(path.join(tmpdir(), 'corium-remaster-'));
  const base = path.join(temp, 'checkout');
  let attached = false;
  try {
    git(root, 'worktree', 'add', '--detach', '--no-checkout', base, 'HEAD');
    attached = true;
    git(base, 'fetch', 'origin', 'refs/heads/' + branch);
    const head = git(base, 'rev-parse', 'FETCH_HEAD').toString().trim();
    git(base, 'checkout', '--detach', head);
    const data = await readLedger(base);
    const unit = data.units.find(u => u.id === id);
    assert(unit?.model.generated && unit.concept.approvedAt, 'Missing approved concept or completed model');
    checkApprovedProportion(unit, data.proportion);
    const model = unit.model;
    assert(unit.concept.approvedGenerationId && model.sourceGenerationId === unit.concept.approvedGenerationId);
    assert.equal(model.generationId, generationId, 'Different Artlist output');
    assert.equal(path.basename(unit.name), unit.name);
    const file = path.posix.join(prefix, '02_Source_GLB', groups[unit.faction], '3D_' + id + '_' + unit.name + '.glb');
    if (model.githubUploaded) {
      assert.equal(model.path, file);
      assert.equal(hash(git(base, 'show', head + ':' + file)), model.sha256);
      console.log(id, 'already verified', model.sha256);
      return;
    }
    const pilot = data.units.find(u => u.id === 'U01');
    assert(id === 'U01' || pilot.model.githubUploaded, 'Verify the U01 pilot first');
    assert.equal(unit.state, 'MODEL_QA_PASSED');
    const qa = model.visualQA;
    assert(qa?.passed && qa.gltfLoader && qa.evidencePath?.startsWith(prefix + '/07_QA/') && !qa.evidencePath.includes('..'), 'Missing GLB visual/loader review');
    assert(git(base, 'cat-file', '-s', head + ':' + qa.evidencePath).toString().trim() !== '0', 'Missing QA evidence');
    const bytes = await inputBytes(input);
    const sha256 = hash(bytes);
    assert.equal(qa.sha256, sha256, 'Reviewed bytes differ from downloaded bytes');
    checkSource(bytes);
    const dest = path.join(base, file);
    await mkdir(path.dirname(dest), {recursive: true});
    await writeFile(dest, bytes, {flag: 'wx'});
    Object.assign(model, {path: file, sha256, bytes: bytes.length, githubUploaded: true});
    unit.state = 'GITHUB_UPLOADED';
    await writeFile(path.join(base, ledger), JSON.stringify(data, null, 2) + '\n');
    const statusPath = prefix + '/STATUS.md';
    await writeFile(path.join(base, statusPath), statusPage(data));
    git(base, 'add', '--', file, ledger, statusPath);
    git(base, 'commit', '-m', 'Intake approved V3 source ' + id);
    // A simultaneous intake advances the remote. The push then fails without overwriting it.
    git(base, 'push', 'origin', 'HEAD:refs/heads/' + branch);
    git(base, 'fetch', 'origin', 'refs/heads/' + branch);
    const fetched = git(base, 'rev-parse', 'FETCH_HEAD').toString().trim();
    const remote = JSON.parse(git(base, 'show', fetched + ':' + ledger)).units.find(u => u.id === id);
    assert.equal(remote.model.sha256, sha256);
    assert.equal(hash(git(base, 'show', fetched + ':' + file)), sha256);
    console.log(id, bytes.length, sha256, fetched);
  } finally {
    if (attached) git(root, 'worktree', 'remove', '--force', base);
    await rm(temp, {recursive: true, force: true});
  }
}

const [command, ...args] = process.argv.slice(2);
if (command === 'check') {
  const data = await check(root);
  console.log(data.units.length, 'unit mappings verified');
} else if (command === 'status') {
  process.stdout.write(statusPage(await readLedger(root)));
} else if (command === 'queue') {
  const data = await check(root);
  const queue = data.units.filter(u => u.state === 'CONCEPT_APPROVED' && u.concept.approvedAt &&
    u.concept.approvedGenerationId && !u.model.generationId && !u.model.githubUploaded);
  console.log(JSON.stringify(queue.map(u => ({id: u.id, generationId: u.concept.approvedGenerationId})), null, 2));
} else if (command === 'upload') {
  await upload(...args);
} else {
  throw Error('Expected check, status, queue or upload');
}
