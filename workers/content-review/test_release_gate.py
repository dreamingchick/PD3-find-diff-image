import copy
import base64
import hashlib
import io
import json
import tempfile
from pathlib import Path
from PIL import Image
import unittest
import release_gate
import catalog
import review
from test_review import fixture, seal, encode


class ReleaseGateTests(unittest.TestCase):
    def approved(self, root, vault, value):
        path = root/'input.json'
        path.write_bytes(encode(value))
        digest = review.submit(vault, path)
        review.decide(vault, digest, 'approved', 'Synthetic QA', 'Synthetic fixture only')
        return digest

    def test_actual_vault_gate_does_not_turn_one_approved_fixture_into_30(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            vault, registry = root/'vault', root/'registry'
            version = self.approved(root, vault, fixture())
            release = catalog.build(vault, registry, [version])
            catalog.activate(vault, registry, release, 'none', 'Synthetic QA', 'Synthetic selection')
            result = release_gate.check(vault, registry, {})
            self.assertFalse(result['ready'])
            self.assertEqual(result['approvedStages'], 1)

    def test_competition_bundle_rejects_practice_picture_and_exports_only_separate_approved_source(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            vault, registry = root/'vault', root/'registry'
            value = fixture()
            version = self.approved(root, vault, value)
            release = catalog.build(vault, registry, [version])
            catalog.activate(vault, registry, release, 'none', 'Synthetic QA', 'Synthetic selection')
            evidence = {'rightsConfirmed': True, 'semanticConfirmed': True, 'ageSuitable': True, 'licenseKind': 'generated', 'reference': 'Synthetic test only', 'reviewer': 'Synthetic QA', 'competitionOnly': True}
            with self.assertRaisesRegex(ValueError, 'practice pool'):
                release_gate.ranked_bundle(vault, registry, version, {version: evidence}, root/'invalid')
            for image in value['images']:
                raw = base64.b64decode(image['data'].split(',')[1])
                with Image.open(io.BytesIO(raw)) as source:
                    source.putpixel((0, 0), (0, 0, 0))
                    stream = io.BytesIO()
                    source.save(stream, format='PNG')
                raw = stream.getvalue()
                image['data'] = 'data:image/png;base64,'+base64.b64encode(raw).decode()
                image['sha256'] = hashlib.sha256(raw).hexdigest()
            value['draft']['id'] = 'competition-fixture'
            seal(value)
            competition = self.approved(root, vault, value)
            output = release_gate.ranked_bundle(vault, registry, competition, {competition: evidence}, root/'private-ranked')
            manifest = json.loads((output/'manifest.private.json').read_text(encoding='utf-8'))
            self.assertEqual(manifest['stage']['version'], competition)
            self.assertEqual(len(manifest['stage']['answers']), 5)
            self.assertTrue(all(name.startswith('/ranked/') for name in manifest['stage']['images']))

    def fixture(self):
        stages, images, evidence = [], {}, {}
        for i, slot in enumerate(release_gate.production_plan()['slots']):
            digest = f'{i:064x}'
            stages.append({'id': slot['id'], 'chapter': slot['chapter'], 'version': digest, 'images': [f'/qa/{digest}-0.webp', f'/qa/{digest}-1.webp']})
            images[f'{digest}-0.webp'] = f'unique-synthetic-fixture-{i}'.encode()
            evidence[digest] = {'rightsConfirmed': True, 'semanticConfirmed': True, 'ageSuitable': True, 'licenseKind': 'generated', 'reference': 'Synthetic test assertion only', 'reviewer': 'Synthetic QA'}
        return stages, images, evidence

    def test_missing_sources_or_attestations_never_count_as_approved_release(self):
        plan = release_gate.production_plan()
        self.assertEqual(len(plan['slots']), 30)
        self.assertFalse(plan['approved'])
        self.assertTrue(all(x['candidateRevision'] is None for x in plan['slots']))
        stages, images, evidence = self.fixture()
        self.assertFalse(release_gate.report(stages[:3], images, evidence)['ready'])
        self.assertFalse(release_gate.report(stages, images, {})['ready'])

    def test_distinct_approved_30_stage_inventory_is_still_blocked_by_duplicate_originals(self):
        stages, images, evidence = self.fixture()
        self.assertTrue(release_gate.report(stages, images, evidence)['ready'])
        images['1'.zfill(64)+'-0.webp'] = images['0'.zfill(64)+'-0.webp']
        self.assertFalse(release_gate.report(stages, images, evidence)['ready'])

    def test_competition_evidence_cannot_count_as_practice_and_false_flags_stay_false(self):
        stages, images, evidence = self.fixture()
        for flag in ['rightsConfirmed', 'semanticConfirmed', 'ageSuitable']:
            bad = copy.deepcopy(evidence)
            bad[stages[0]['version']][flag] = False
            self.assertFalse(release_gate.report(stages, images, bad)['ready'])
        evidence[stages[0]['version']]['competitionOnly'] = True
        self.assertFalse(release_gate.report(stages, images, evidence)['ready'])
