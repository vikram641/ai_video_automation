import hashlib, json, struct, unittest
from pathlib import Path
from pipeline.shorts import library

class Phase3A(unittest.TestCase):
    def test_bundled_model(self):
        base = library.V3D / 'public/models'
        manifest = json.loads((base / 'manifest.json').read_text())
        for item in manifest.values():
            data = (base / item['file']).read_bytes()
            self.assertEqual(hashlib.sha256(data).hexdigest(), item['sha256'])
            self.assertEqual(struct.unpack_from('<4sII', data), (b'glTF', 2, len(data)))
            length, kind = struct.unpack_from('<I4s', data, 12)
            self.assertEqual(kind, b'JSON')
            doc = json.loads(data[20:20+length])
            self.assertTrue(doc['meshes'])
            self.assertTrue(all('uri' not in b for b in doc.get('buffers', [])))
            self.assertTrue(all('uri' not in i for i in doc.get('images', [])))
            self.assertEqual(item['license'], 'CC0-1.0')
    def test_registry(self):
        lib = library.load()
        self.assertEqual(library.resolve('orbital_satellite', lib), 'orbital_satellite')
        self.assertIn('v1', lib['orbital_satellite']['designs'])
        self.assertIn('orbital_satellite', (library.OBJ_DIR / 'registry.ts').read_text())
