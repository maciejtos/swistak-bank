from pathlib import Path
import base64
import hashlib
import re
import json
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1] / 'public'
errors = []
pages = list(ROOT.glob('*.html'))



def reference(file, url):
    parsed = urlsplit(url)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return
    target = (file.parent / unquote(parsed.path)).resolve()
    if not target.is_relative_to(ROOT.resolve()) or not target.is_file():
        errors.append(f'{file.relative_to(ROOT)}: brak pliku {url}')


try:
    catalog = json.loads((ROOT / 'assets/offers.json').read_text(encoding='utf-8'))
    for product in catalog['products']:
        reference(ROOT / 'oferty.html', product['href'])
        reference(ROOT / 'oferty.html', product['image'])
except (OSError, ValueError, TypeError, KeyError):
    errors.append('Nieprawidłowy katalog assets/offers.json')

for file in pages:
    html = file.read_text(encoding='utf-8')
    if 'Content-Security-Policy' not in html:
        errors.append(f'{file.name}: brak CSP')
    for url in re.findall(r'(?:src|href)="([^"]+)"', html):
        reference(file, url)
    for attrs, code in re.findall(r'<script\b([^>]*)>(.*?)</script>', html, re.S | re.I):
        if not re.search(r'\bsrc\s*=', attrs, re.I) and code.strip():
            digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
            if 'sha256-' + digest not in html:
                errors.append(f'{file.name}: nieaktualny hash skryptu')
for file in ROOT.rglob('*.css'):
    for url in re.findall(r'url\(\s*[\'\"]?([^\s\)\'\"]+)', file.read_text(encoding='utf-8')):
        reference(file, url)
if errors:
    raise SystemExit('\n'.join(errors))
print(f'PASS: {len(pages)} stron, lokalne zasoby HTML/CSS i hashe CSP.')
