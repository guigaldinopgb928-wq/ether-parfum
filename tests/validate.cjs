/* Execute com Node.js na raiz do repositório. Nenhuma dependência externa. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dist = path.resolve(__dirname,'../dist');
function read(file) {
  const target = path.resolve(dist, file);
  assert.ok(target.startsWith(dist + path.sep), 'Referência fora de dist: ' + file);
  const data = fs.readFileSync(target);
  assert.ok(data.length > 0, 'Arquivo vazio: ' + file);
  return data;
}
const html = read('index.html').toString();
const css = read('style.css').toString();
for(const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if(!match[1].startsWith('data:')) read(match[1]);
}
const scripts = [...html.matchAll(/<script defer src="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(scripts,['engine/three-core.js','engine/ether-3d.js','js/story.js','js/boutique.js']);
for (const file of scripts) new vm.Script(read(file).toString(),{filename:file});
const fonts = [...css.matchAll(/url\(["']?(fonts\/[^"')]+)["']?\)/g)].map(m=>m[1]);
assert.equal(fonts.length,10);
for(const font of fonts) assert.match(read(font).toString('ascii',0,4),/^wOF[F2]$/);
const images=['hero','cloud','bottle','citrus','iris','wood','vortex','mist','shop'];
for (const stem of ['detail', ...images, ...images.map(v=>v+'-portrait')]){
  const b=read('stills/'+stem+'.webp');
  assert.equal(b.toString('ascii',8,12),'WEBP');
  assert.equal(b.readUInt32LE(4)+8,b.length);
}
const cues=[...html.matchAll(/data-cue="([^"]+)"/g)].map(m=>m[1].split(' ').map(Number));
assert.equal(cues.length,10);
for (const [a,b,c,d] of cues) assert.ok(a<b && b<c && c<d);
const story=read('js/story.js').toString();
const visits=[...story.matchAll(/start: ([\d.]+), visit: ([\d.]+)/g)].map(m=>m.slice(1).map(Number));
assert.equal(visits.length,6);
for(const [i,[start,visit]] of visits.entries()){
  assert.ok(start<=visit && visit<(visits[i+1]?.[0]??1));
  assert.ok(cues.some(([,b,c])=>visit>=b && visit<=c));
}
console.log('OK • 6 capítulos, 10 transições, 4 scripts, 10 fontes e 19 imagens locais.');
