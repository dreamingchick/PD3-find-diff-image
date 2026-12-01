import copy
import json
import tempfile
import unittest
from pathlib import Path

import review
from test_review import encode, fixture, seal


def side_fixture():
    p = fixture()
    d = p['draft']
    d.update(geometryVersion=2, requiredStars=20)
    for r in d['regions']:
        x0, y0, x1, y1 = r['box'];n = d['resolution']
        r['markers'] = [dict(x=(x0+8)/n, y=(y0+8)/n, r=4/n), dict(x=(x0+5)/n, y=(y0+5)/n, r=5/n)]
        r['hitboxes'] = [dict(shape='rect', x=x0/n, y=y0/n, w=16/n, h=16/n), dict(shape='polygon', points=[[x0/n, y0/n], [x1/n, y0/n], [x0/n, y1/n]])]
    d['regions'][1]['hitboxes'][0] = dict(shape='circle', x=68/256, y=88/256, r=8/256)
    seal(p)
    return p


class GeometryTests(unittest.TestCase):
    def test_roundtrip_preserves_both_markers_polygons_and_star_gate(self):
        p = side_fixture();result = review.validate_package(encode(p));stage = review.stage_value(result)
        self.assertEqual(stage['requiredStars'], 20)
        for r, a in zip(p['draft']['regions'], stage['answers']):
            self.assertEqual(a['markers'], r['markers']);self.assertEqual(a['hitboxes'], r['hitboxes'])
            self.assertEqual({k:a[k] for k in ('x','y','r')}, r['markers'][0])

    def test_geometry_and_gate_edits_invalidate_the_prior_request(self):
        for field in ('marker','hitbox','stars'):
            p = side_fixture()
            if field == 'marker': p['draft']['regions'][0]['markers'][1]['r'] += .001
            if field == 'hitbox': p['draft']['regions'][0]['hitboxes'][0]['w'] += .001
            if field == 'stars': p['draft']['requiredStars'] += 1
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'stale review request'):
                review.validate_package(encode(p))

    def test_content_preflight_cannot_submit_an_unsigned_draft(self):
        p = side_fixture();del p['reviewRequest']
        self.assertEqual(len(review.validate_content(encode(p))['counts']), 5)
        with self.assertRaisesRegex(ValueError, 'missing or stale'):
            review.validate_package(encode(p))

    def test_side_geometry_cannot_be_silently_downgraded(self):
        p = side_fixture();del p['draft']['geometryVersion'];del p['draft']['requiredStars']
        with self.assertRaisesRegex(ValueError, 'side geometry needs'):
            review.validate_content(encode(p))

    def test_invalid_geometry_is_rejected(self):
        for kind in ('version','boolean','nan','outside','missing-side','unknown','self-cross','ambiguous','wrong-side'):
            p = side_fixture();d = p['draft'];r = d['regions'][0]
            if kind == 'version': d['geometryVersion'] = 3
            if kind == 'boolean': r['markers'][0]['x'] = True
            if kind == 'nan': r['markers'][0]['x'] = float('nan')
            if kind == 'outside': r['hitboxes'][0]['w'] = 1
            if kind == 'missing-side': r['markers'].pop()
            if kind == 'unknown': r['hitboxes'][0]['shape'] = 'ellipse'
            if kind == 'self-cross': r['hitboxes'][1]['points'] = [[0,0],[1,1],[0,1],[.9,0]]
            if kind == 'ambiguous': d['regions'][1]['hitboxes'][0] = copy.deepcopy(r['hitboxes'][0])
            if kind == 'wrong-side': r['markers'][1]['x'] = .95
            with self.subTest(kind=kind), self.assertRaises(ValueError):
                review.validate_content(encode(p))


class ApprovedGeometryTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory();self.root = Path(self.temp.name)
        self.vault = self.root/'private-vault';self.input = self.root/'request.json'
        self.package = side_fixture();self.input.write_bytes(encode(self.package))

    def tearDown(self):
        self.temp.cleanup()

    def test_cross_language_canonical_content_ignores_noncontent_flags(self):
        # Browser Studio stays v1; its original canonical fixture is tested separately.
        self.assertEqual(review.parse_draft(self.package['draft']), self.package['draft'])

    def test_pending_cannot_stage_and_approval_binds_exact_revision(self):
        digest = review.submit(self.vault, self.input)
        with self.assertRaises(FileNotFoundError):review.stage(self.vault, digest, self.root/'pending')
        review.decide(self.vault, digest, 'approved', 'Synthetic QA reviewer', 'Generated fixture only')
        out = review.stage(self.vault, digest, self.root/'approved')
        stage = json.loads((out/'stage.json').read_text(encoding='utf-8'))
        self.assertEqual(stage['answers'][0]['markers'], self.package['draft']['regions'][0]['markers'])
        self.assertEqual(stage['answers'][0]['hitboxes'], self.package['draft']['regions'][0]['hitboxes'])


if __name__ == '__main__':
    unittest.main()
