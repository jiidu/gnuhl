#!/usr/bin/env node
// GnuHL – builds a single-file, server-less version of the game into dist/gnuhl.html
// (bots only). Scripts and images from public/ are inlined.
// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundleClient } from './bundle-client.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const GAME_TAG = '<script type="module" src="client/main.js"></script>';

async function inlineGame(html) {
  if (!html.includes(GAME_TAG)) {
    throw new Error(`index.html has no ${GAME_TAG}`);
  }
  const script = (await bundleClient()).replace(/<\/script>/g, '<\\/script>');
  return html.split(GAME_TAG).join(`<script>\n${script}\n</script>`);
}

function inlineImages(html) {
  const images = fs.readdirSync(path.join(PUBLIC, 'img')).filter((name) => name.endsWith('.png'));
  for (const image of images) {
    const data = fs.readFileSync(path.join(PUBLIC, 'img', image)).toString('base64');
    html = html.split(`img/${image}`).join(`data:image/png;base64,${data}`);
  }
  return html;
}

const page = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8');
const html = inlineImages(await inlineGame(page));

const outDir = path.join(ROOT, 'dist');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'gnuhl.html'), html);
console.log(`dist/gnuhl.html  ${(html.length / 1024).toFixed(0)} KB`);
