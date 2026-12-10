'use strict';
const fs = require('node:fs');
const path = require('node:path');
const project = path.resolve(__dirname, '..');
const source = path.resolve(project, '..', '..', 'games', 'prism-breaker', 'game');
const target = path.join(project, 'www');
const staging = path.join(project, '.www-staging');

// Only web assets go into the Android app: no node_modules, Android source,
// package configuration, credentials or other portal games.
const required = [
  'index.html', 'css/style.css', 'js/i18n.js', 'js/storage.js',
  'js/audio.js', 'js/ads.js', 'js/levels.js', 'js/generator.js',
  'js/physics.js', 'js/renderer.js', 'js/ui.js', 'js/game.js',
  'js/selftest.js'
];

for (const name of required) {
  const file = path.join(source, name);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    throw new Error('Missing Prism Breaker source: ' + file + '. Clone/pull the entire strona repository.');
  }
}
function copyTree(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isSymbolicLink()) throw new Error('Unexpected symlink in web assets: ' + src);
    if (entry.isDirectory()) copyTree(src, dst);
    else if (entry.isFile()) fs.copyFileSync(src, dst);
  }
}
fs.rmSync(staging, { recursive: true, force: true });
fs.mkdirSync(staging, { recursive: true });
try {
  fs.copyFileSync(path.join(source, 'index.html'), path.join(staging, 'index.html'));
  for (const dir of ['css', 'js']) copyTree(path.join(source, dir), path.join(staging, dir));
  // These optional folders may be used for future game artwork and audio.
  for (const dir of ['assets', 'images', 'audio', 'fonts']) {
    if (fs.statSync(path.join(source, dir), { throwIfNoEntry: false })?.isDirectory()) {
      copyTree(path.join(source, dir), path.join(staging, dir));
    }
  }
  const html = fs.readFileSync(path.join(staging, 'index.html'), 'utf8');
  for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    const ref = match[1];
    if (/^(?:https?:|\/\/|data:|#|mailto:|javascript:)/i.test(ref)) continue;
    const dest = path.resolve(staging, ref.split(/[?#]/)[0]);
    if (!dest.startsWith(staging + path.sep) || !fs.existsSync(dest)) {
      throw new Error('Missing or unsafe local HTML resource: ' + ref);
    }
  }
  // Existing www is generated output, never the canonical game source.
  fs.rmSync(target, { recursive: true, force: true });
  fs.renameSync(staging, target);
  console.log('Prepared Prism Breaker in ' + target);
} catch (error) {
  fs.rmSync(staging, { recursive: true, force: true });
  throw error;
}
