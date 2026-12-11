import fs from 'node:fs';
import path from 'node:path';
const repo = path.resolve(import.meta.dirname, '..');
const target = 'C:/Users/Gram/.codex/visualizations/2026/12/07/01a24f0b-ebfb-7883-8fef-5dbe5a577bbc/bni-one-member-journey.html';
let html = fs.readFileSync(target, 'utf8');
const backup = path.join(repo, 'design/before-platform.html');
if (!fs.existsSync(backup)) fs.writeFileSync(backup, html);
const start = html.indexOf('<section class="one-section one-split" id="one-join"');
const end = html.indexOf('<section class="one-section one-renew"');
const newStart = html.indexOf('<section class="one-platform"');
if (end < 0 || (start < 0 && newStart < 0)) throw new Error('교체할 플랫폼 영역을 찾지 못했습니다.');
html = html.slice(0, start < 0 ? newStart : start) + fs.readFileSync(path.join(repo, 'design/platform-section.html'), 'utf8') + html.slice(end);
html = html.replace(/\s*<style id="one-platform-style">[\s\S]*?<\/style>/, '');
html = html.replace('</style>', '</style>\n<style id="one-platform-style">\n' + fs.readFileSync(path.join(repo, 'design/platform-section.css'), 'utf8') + '\n</style>');
for (const id of ['one-join','one-welcome','one-grow','one-service-feedback']) {
  if ((html.match(new RegExp(`id="${id}"`, 'g')) || []).length !== 1) throw new Error(`중복 또는 누락: ${id}`);
}
fs.writeFileSync(target, html);
console.log(JSON.stringify({bytes:Buffer.byteLength(html), platformSections:(html.match(/class="one-platform"/g)||[]).length}));
