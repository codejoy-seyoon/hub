"""Bring approved text, vector geometry and styles into the code checkout."""
from pathlib import Path
import json
import re
import xml.etree.ElementTree as ET

repo = Path(__file__).resolve().parents[1]
source = Path('C:/Users/Gram/Documents/Codex/2026-12-07/x20-hub-bnikorea-com/work/bni-one-design')
preview = Path('C:/Users/Gram/.codex/visualizations/2026/12/07/01a24f0b-ebfb-7883-8fef-5dbe5a577bbc/bni-one-member-journey.html')
target = repo / 'components/one'
target.mkdir(parents=True, exist_ok=True)
(repo / 'lib/one').mkdir(parents=True, exist_ok=True)
html = preview.read_text(encoding='utf-8')
styles = re.findall(r'<style[^>]*>(.*?)</style>', html, re.S)
(target / 'one.css').write_text('\n'.join(styles), encoding='utf-8')
(repo / 'lib/one/map-data.json').write_bytes((source / 'map-data.json').read_bytes())
svg = ET.fromstring((source / 'korea-map.svg').read_text(encoding='utf-8'))
paths = [{'name': e.attrib['data-area'], 'path': e.attrib['d']} for e in svg.iter('path') if 'data-area' in e.attrib]
points = {}
for e in svg.iter('g'):
    if 'data-area' in e.attrib:
        c = e.find('circle')
        points[e.attrib['data-area']] = [float(c.attrib['cx']), float(c.attrib['cy'])]
(repo / 'lib/one/national-map.json').write_text(json.dumps({'paths': paths, 'points': points}, ensure_ascii=False), encoding='utf-8')
print(f'Imported {len(paths)} provinces, {len(points)} reference points and {len(styles)} style blocks.')
