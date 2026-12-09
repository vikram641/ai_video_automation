import unittest
from pipeline.shorts import library
from pipeline.shorts.assets import match_asset, validate_models

class Phase3B(unittest.TestCase):
    def test_matching(self):
        manifest = validate_models(library.V3D / 'public/models')
        lib = library.load()
        self.assertEqual(match_asset('communications satellite', 'hero', lib, manifest), 'orbital_satellite')
        for name in ['space station', 'ISS', 'satellite cabin', 'solar panel']:
            self.assertIsNone(match_asset(name, 'hero', lib, manifest))
        self.assertIsNone(match_asset('communications satellite', 'set', lib, manifest))

    def test_detailed_satellite_clip(self):
        import json, struct
        base = library.V3D / 'public/models'
        item = validate_models(base)['orbital_satellite']
        data = (base / item['file']).read_bytes()
        length = struct.unpack_from('<I', data, 12)[0]
        doc = json.loads(data[20:20+length])
        self.assertGreaterEqual(len(doc['meshes']), 100)
        self.assertEqual([a['name'] for a in doc['animations']], item['clips'])
        for animation in doc['animations']:
            for channel in animation['channels']:
                self.assertLess(channel['target']['node'], len(doc['nodes']))
                sampler = animation['samplers'][channel['sampler']]
                self.assertEqual(doc['accessors'][sampler['input']]['count'], doc['accessors'][sampler['output']]['count'])
