"""Conservative, offline asset matching and bundled model integrity checks."""
import hashlib
import json
import re
import struct
from pathlib import Path


def validate_models(base: Path) -> dict:
    manifest = json.loads((base / 'manifest.json').read_text())
    for name, item in manifest.items():
        file = item['file']
        if not re.fullmatch(r'[a-z0-9_]+\.glb', file) or item['license'] not in {'CC0-1.0', 'CC-BY-4.0'} or not item.get('source'):
            raise ValueError(f'Untrusted asset: {name}')
        data = (base / file).read_bytes()
        if hashlib.sha256(data).hexdigest() != item['sha256'] or struct.unpack_from('<4sII', data) != (b'glTF', 2, len(data)):
            raise ValueError(f'Invalid asset: {name}')
        length, kind = struct.unpack_from('<I4s', data, 12)
        if kind != b'JSON':
            raise ValueError(f'Invalid GLB JSON: {name}')
        doc = json.loads(data[20:20+length])
        if not doc.get('meshes') or any('uri' in x for x in doc.get('buffers', []) + doc.get('images', [])):
            raise ValueError(f'External or empty asset: {name}')
    return manifest


def match_asset(name: str, kind: str, lib: dict, manifest: dict) -> str | None:
    """Only curated equivalent phrases; never guess from shared generic words."""
    normalize = lambda s: re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
    query = normalize(name)
    matches = [key for key, item in manifest.items() if key in lib and item['kind'] == kind and query in {normalize(key), *(normalize(x) for x in item.get('equivalents', []))}]
    return matches[0] if len(matches) == 1 else None
