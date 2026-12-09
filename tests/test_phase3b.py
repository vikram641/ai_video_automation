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
