// Export only the operator-selected BETA balance. No LAB rows, jobs or credentials.
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {catalog, fingerprint} from './store.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const database = path.join(process.env.CORIUM_LAB_DIR || path.join(repo, '.corium-lab'), 'lab.sqlite');
const db = new DatabaseSync(database, {readOnly:true});
const row = db.prepare("SELECT id, units, economy FROM snaps WHERE id = (SELECT json_extract(doc,'$.beta') FROM control WHERE id=1)").get();
db.close();
if (!row) throw new Error('No active BETA snapshot');
const units = JSON.parse(row.units), economy = JSON.parse(row.economy);
if (fingerprint(economy ? {units,economy} : units) !== row.id) throw new Error('BETA snapshot hash mismatch');
const base = catalog(readFileSync(path.join(repo, 'dist/territos/captains.js'), 'utf8')).units;
const snapshot = {version:row.id, economy};
if (fingerprint(base) !== fingerprint(units)) snapshot.units = units;
writeFileSync(path.join(repo, 'infra/beta/balance.json'), JSON.stringify(snapshot,null,2)+'\n');
console.log('Exported BETA', row.id);
