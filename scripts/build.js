#!/usr/bin/env node
// GnuHL – builds a single-file, server-less version of the game into dist/gnuhl.html
// (bots only). Scripts and images from public/ are inlined.
// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');

for (const name of ['sim.js', 'room.js', 'game.js']) {
  const js = fs.readFileSync(path.join(pub, name), 'utf8').replace(/<\/script>/g, '<\\/script>');
  const tag = `<script src="${name}"></script>`;
  if (!html.includes(tag)) {
    throw new Error(`index.html has no ${tag}`);
  }
  html = html.split(tag).join(`<script>\n${js}\n</script>`);
}
for (const img of fs.readdirSync(path.join(pub, 'img'))) {
  if (!img.endsWith('.png')) {
    continue;
  }
  const data = fs.readFileSync(path.join(pub, 'img', img)).toString('base64');
  html = html.split(`img/${img}`).join(`data:image/png;base64,${data}`);
}

const out = path.join(root, 'dist');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'gnuhl.html'), html);
console.log(`dist/gnuhl.html  ${(html.length / 1024).toFixed(0)} KB`);
