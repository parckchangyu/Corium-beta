"""Reproduce the audited external PUBLIC reference without running its JavaScript."""

import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[2]
HEAD = '2b9bd1dbed54bc4729bb54f8ff2abf1173be2bda'
URL = 'https://parckchangyu.github.io/Corium/'
OUTPUT = ROOT / 'tools/lab/public-baseline.json'


def sha(data):
    return sha256(data).hexdigest()


def digest_json(value):
    return sha(json.dumps(value, sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode())


def read_declaration(script, declaration):
    start = script.index(declaration) + len(declaration)
    value, length = json.JSONDecoder().raw_decode(script[start:])
    return value, script[start : start + length]


def inventory(units, fields):
    return {
        'count': len(units),
        'byFaction': dict(sorted(Counter(u['faction'] for u in units).items())),
        'baseRanges': {field: [min(u[field] for u in units), max(u[field] for u in units)]
                       for field in fields},
    }


def audit(checkout, live):
    def git(*args):
        return subprocess.check_output(['git', '-C', checkout, *args])

    if git('rev-parse', HEAD + '^{commit}').decode().strip() != HEAD:
        raise ValueError('Pinned original PUBLIC commit is missing')
    paths = git('ls-tree', '-r', '-z', '--name-only', HEAD).decode().rstrip('\0').split('\0')
    files = {p: git('show', f'{HEAD}:{p}') for p in paths}

    if live:
        for name in ('index.html', 'js/core.js'):
            with urlopen(URL + name, timeout=20) as response:
                if sha(response.read()) != sha(files[name]):
                    raise ValueError(f'Online file differs from pinned PUBLIC: {name}')

    units, raw = read_declaration(files['js/core.js'].decode(), 'const unitDefs = ')
    beta_file = ROOT / 'dist/territos/captains.js'
    elites, _ = read_declaration(beta_file.read_text(encoding='utf8'), 'const UNITS = ')
    records = list(units.values())
    source_ids = sorted(unit['id'] for unit in records)
    target_ids = sorted(unit['id'] for unit in elites)
    if len(set(source_ids)) != 60 or len(set(target_ids)) != 60:
        raise ValueError('Unexpected roster identities; a new compatibility audit is required')
    shared_ids = sorted(set(source_ids).intersection(target_ids))
    shared_names = sorted({u['name'] for u in records} & {u['name'] for u in elites})
    if shared_ids or shared_names:
        raise ValueError('Identity evidence changed; review unit roles and rules before mapping')

    core_sha = sha(files['js/core.js'])
    data_sha = digest_json(units)
    return {
        'schemaVersion': 1,
        'sourceUrl': URL,
        'repository': 'https://github.com/parckchangyu/Corium',
        'sourceBranch': 'main',
        'commit': HEAD,
        'buildVersion': 'git-' + HEAD,
        'engineVersion': 'legacy-core-' + core_sha[:12],
        'balanceVersion': 'legacy-units-' + data_sha[:12],
        'displayVersionLabels': {
            'htmlComment': 'v0.19.42', 'htmlTitle': 'CORIUM Prototype v0.20.0',
            'changelog': 'v0.20.1 — Main Menu Layout Rebuild',
        },
        'entry': 'index.html',
        'battleSource': 'js/core.js',
        'sourceHashes': {p: sha(b) for p, b in files.items()},
        'dataHashes': {'unitDefsDeclaration': sha(raw.encode()), 'canonicalUnitDefs': data_sha},
        'rules': {
            'players': 1, 'localAI': 3, 'rows': 15, 'cols': 15, 'unitCapPerTeam': 30,
            'startingCorium': 5, 'coriumVictory': 200, 'lastSurvivorWins': True,
            'damage': 'max(1, round(atk * 100 / (100 + def)))',
        },
        'inventory': inventory(records, ['hp', 'atk', 'def', 'spd', 'range', 'move', 'cost', 'vision']),
        'referenceUnits': units,
        'comparisonTarget': {
            'path': 'dist/territos/captains.js', 'sourceSha256': sha(beta_file.read_bytes()),
            **inventory(elites, ['hp', 'atk', 'defense', 'spd', 'rng', 'mov', 'cost']),
        },
        'compatible': False,
        'compatibility': {
            'status': 'incompatible',
            'mappings': [], 'sharedIDs': shared_ids, 'sharedNames': shared_names,
            'unmapped': {'sourceIDs': source_ids, 'targetIDs': target_ids},
            'reason': 'PUBLIC 분대와 테리토스 엘리트의 ID·이름이 모두 다르며 방어 공식·비용·턴 처리도 다릅니다.',
        },
    }


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('public_checkout', type=Path)
    cli.add_argument('--check', action='store_true', help='compare the recorded reference without writing')
    cli.add_argument('--live', action='store_true', help='verify the live entry HTML and engine bytes over HTTPS')
    args = cli.parse_args()
    data = audit(args.public_checkout, args.live)
    encoded = json.dumps(data, ensure_ascii=False, indent=2) + '\n'
    if args.check:
        if OUTPUT.read_text(encoding='utf8') != encoded:
            raise SystemExit('Reference or comparison roster changed; re-audit before replacing')
    else:
        OUTPUT.write_text(encoded, encoding='utf8')
    print(data['commit'], data['engineVersion'], data['balanceVersion'],
          data['compatibility']['status'], '60 / 60 profiles, 0 mappings')


if __name__ == '__main__':
    main()
