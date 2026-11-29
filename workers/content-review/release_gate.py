"""Fail-closed staging content readiness. Human rights/semantic attestations are never inferred."""
import argparse
import hashlib
import json
from pathlib import Path
import catalog
import review

CHAPTERS = ('일상', '자연', '신화와 환상')


def attested(value, competition=False):
    return (isinstance(value, dict) and value.get('rightsConfirmed') is True
            and value.get('semanticConfirmed') is True and value.get('ageSuitable') is True
            and value.get('licenseKind') in ('original', 'generated', 'licensed')
            and isinstance(value.get('reference'), str) and 8 <= len(value['reference']) <= 1000
            and isinstance(value.get('reviewer'), str) and 1 <= len(value['reviewer'].strip()) <= 120
            and value.get('competitionOnly', False) is competition)


def report(stages, images, evidence):
    blockers = []
    if len(stages) < 30:
        blockers.append('30 approved practice stages required')
    counts = {chapter: sum(s.get('chapter') == chapter for s in stages) for chapter in CHAPTERS}
    for chapter, count in counts.items():
        if count < 10:
            blockers.append(f'{chapter}: ten approved stages required')
    originals = []
    for stage in stages:
        version = stage['version']
        original = images[Path(stage['images'][0]).name]
        originals.append(hashlib.sha256(original).hexdigest())
        if not attested(evidence.get(version)):
            blockers.append(f'{stage["id"]}: explicit rights/semantic/age evidence missing')
    if len(set(originals)) != len(originals):
        blockers.append('byte-duplicate original pictures cannot count as distinct stages')
    return {'version': 1, 'target': 'staging', 'ready': not blockers, 'approvedStages': len(stages),
            'chapters': counts, 'uniqueOriginals': len(set(originals)), 'blockers': blockers}


def check(vault, registry, evidence):
    active, stages, images = catalog.active_snapshot(vault, registry)
    result = report(stages, dict(images), evidence)
    result['releaseId'] = active['releaseId']
    return result


def production_plan():
    return {'version': 1, 'target': 'staging', 'approved': False, 'slots': [
        {'id': f'ch{c+1}-{n+1:02}', 'chapter': chapter,
         'difficulty': 'easy' if n < 4 else 'normal' if n < 8 else 'hard',
         'candidateRevision': None, 'reviewStatus': 'needs-source-and-human-review'}
        for c, chapter in enumerate(CHAPTERS) for n in range(10)]}


def ranked_bundle(vault, registry, version, evidence, output):
    # Competition images must not be the originals whose answers ship in practice.
    _, practice, images = catalog.active_snapshot(vault, registry)
    result, decision = review.approved_revision(vault, version)
    stage = review.stage_value(result)
    review.require(attested(evidence.get(version), True), 'competition rights/semantic evidence required')
    hashes = {hashlib.sha256(dict(images)[Path(s['images'][0]).name]).hexdigest() for s in practice}
    review.require(hashlib.sha256(result['binaries'][0][0]).hexdigest() not in hashes, 'competition image is already in the practice pool')
    for answer in stage['answers']:
        boxes = answer.get('hitboxes')
        review.require(boxes and boxes[0] == boxes[1] and boxes[0].get('shape') == 'rect', 'ranked export supports linked Studio rectangles only')
    destination = review.private_destination(output)
    review.require(not destination.exists(), 'use a fresh private ranked output')
    destination.mkdir(parents=True)
    for side, (raw, extension) in enumerate(result['binaries']):
        (destination/f'{version}-{side}.{extension}').write_bytes(raw)
    stage['images'] = [f'/ranked/{version}-{i}.{extension}' for i, (_, extension) in enumerate(result['binaries'])]
    # Kept outside static assets: this file contains private answer geometry.
    review.write_json(destination/'manifest.private.json', {'format': 'pd3-ranked-staging', 'version': 1,
                      'target': 'staging', 'stage': stage, 'decision': decision, 'evidence': evidence[version]})
    return destination


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path)
    parser.add_argument('--vault', type=Path)
    parser.add_argument('--registry', type=Path)
    parser.add_argument('--evidence', type=Path)
    parser.add_argument('--plan', action='store_true')
    parser.add_argument('--ranked-version')
    args = parser.parse_args()
    try:
        target = review.private_destination(args.output)
        if args.plan:
            review.require(not target.exists(), 'output exists')
            target.parent.mkdir(parents=True, exist_ok=True)
            with target.open('x', encoding='utf-8') as stream:
                json.dump(production_plan(), stream, ensure_ascii=False, indent=2)
            print('30 empty production slots created; no content approved')
            return
        review.require(args.vault and args.registry and args.evidence, 'private vault registry and evidence are required')
        evidence = catalog.read_json(args.evidence)
        if args.ranked_version:
            ranked_bundle(args.vault, args.registry, args.ranked_version, evidence, target)
            print('approved competition-only private bundle created; no database or live deployment changed')
            return
        value = check(args.vault, args.registry, evidence)
        review.require(not target.exists(), 'report output exists')
        with target.open('x', encoding='utf-8') as stream:
            json.dump(value, stream, ensure_ascii=False, indent=2)
        print(json.dumps({'ready': value['ready'], 'approvedStages': value['approvedStages'], 'blockers': len(value['blockers'])}))
        if not value['ready']:
            raise SystemExit(2)
    except (ValueError, KeyError, OSError, TypeError) as error:
        parser.exit(1, f'Content gate rejected: {error}\n')


if __name__ == '__main__':
    main()
