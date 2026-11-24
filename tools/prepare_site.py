from pathlib import Path
import base64
import hashlib
import re
import shutil
import os
import subprocess
from urllib.parse import urlsplit, urlunsplit, parse_qsl, urlencode

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'public'


def secure_html(html):
    html = html.replace('\r\n', '\n').replace('\r', '\n')
    def version_asset(match):
        attr, value = match.groups()
        url = urlsplit(value)
        if url.scheme or url.netloc or Path(url.path).suffix not in {'.js', '.css'}:
            return match[0]
        asset = (ROOT / url.path).resolve()
        if not asset.is_relative_to(ROOT.resolve()) or not asset.is_file():
            return match[0]
        version = hashlib.sha256(asset.read_bytes()).hexdigest()[:12]
        query = [(key, item) for key, item in parse_qsl(url.query) if key != 'v'] + [('v', version)]
        return attr + '="' + urlunsplit((url.scheme, url.netloc, url.path, urlencode(query), url.fragment)) + '"'
    html = re.sub(r'(src|href)="([^"]+)"', version_asset, html)

    html = re.sub(r'<meta\s+http-equiv="Content-Security-Policy"[^>]*>', '', html, flags=re.I)
    hashes = []
    for attrs, code in re.findall(r'<script\b([^>]*)>(.*?)</script>', html, re.S | re.I):
        if not re.search(r'\bsrc\s*=', attrs, re.I) and code.strip():
            digest = base64.b64encode(hashlib.sha256(code.encode()).digest()).decode()
            hashes.append("'sha256-" + digest + "'")
    policy = "default-src 'self'; script-src 'self' " + ' '.join(hashes)
    policy += "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"
    meta = '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="referrer" content="no-referrer">'
    html = re.sub(r'<meta name="referrer"[^>]*>', '', html, flags=re.I)
    return re.sub(r'(<meta charset="[^"]+">)', lambda m: m[0] + meta, html, count=1, flags=re.I)


def main():
    if OUTPUT.is_symlink() or OUTPUT.resolve() != ROOT.resolve() / 'public':
        raise SystemExit('Nieprawidłowy katalog publikacji.')
    if OUTPUT.exists():
        shutil.rmtree(OUTPUT)
    OUTPUT.mkdir()
    for file in ROOT.iterdir():
        if file.suffix in {'.html', '.css', '.js'}:
            if file.suffix == '.html':
                (OUTPUT / file.name).write_text(secure_html(file.read_text(encoding='utf-8')), encoding='utf-8', newline='\n')
            else:
                shutil.copy2(file, OUTPUT / file.name)
    shutil.copytree(ROOT / 'assets', OUTPUT / 'assets', ignore=shutil.ignore_patterns('src', 'vendor', 'tools', 'README.md', 'package.json', 'index.html', 'assets', '*.glb', '*.png', '*.ttf', '*.prompt.txt', 'przyjaciel_swistak.min.js', 'przyjaciel-swistak-3d'))
    # Publish only the restored mascot runtime; never publish the replaced model.
    mascot = ROOT / 'assets' / 'przyjaciel-swistak-3d'
    target = OUTPUT / 'assets' / 'przyjaciel-swistak-3d'
    (target / 'dist').mkdir(parents=True, exist_ok=True)
    shutil.copy2(mascot / 'dist' / 'przyjaciel_swistak.iife.js', target / 'dist' / 'przyjaciel_swistak.iife.js')
    shutil.copy2(mascot / 'vendor' / 'THREE_LICENSE.txt', target / 'THREE_LICENSE.txt')
    minifier = os.environ.get('SWISTAK_ESBUILD') or shutil.which('esbuild')
    if minifier:
        entries = [str(file) for file in OUTPUT.iterdir() if file.suffix in {'.js', '.css'}]
        subprocess.run([minifier, *entries, '--outdir=' + str(OUTPUT), '--allow-overwrite', '--minify', '--legal-comments=inline'], check=True)
    print('Gotowy katalog public: tylko pliki używane przez stronę, bez narzędzi i źródeł modelu.')


if __name__ == '__main__':
    main()
