#!/usr/bin/env node
// GnuHL – raises the version number everywhere it is kept: package.json, package-lock.json and
// public/sim/version.js (which the game and the server read it from).
//   npm run version:patch   0.1.0 -> 0.1.1   (fixes and small changes)
//   npm run version:minor   0.1.3 -> 0.2.0   (new features)
//   npm run version:major   0.9.0 -> 1.0.0
// Copyright (C) 2026 JP Hakoluoto. GPL-3.0-or-later with additional terms, see LICENSE and ADDITIONAL-TERMS.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const part = process.argv[2] || 'patch';
const pkgFile = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
const [major, minor, patch] = pkg.version.split('.').map(Number);
const next =
  part === 'major'
    ? `${major + 1}.0.0`
    : part === 'minor'
      ? `${major}.${minor + 1}.0`
      : part === 'patch'
        ? `${major}.${minor}.${patch + 1}`
        : null;
if (!next) {
  console.error('Usage: bump-version.js [patch|minor|major]');
  process.exit(1);
}

pkg.version = next;
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');

const lockFile = path.join(root, 'package-lock.json');
if (fs.existsSync(lockFile)) {
  const lock = JSON.parse(fs.readFileSync(lockFile, 'utf8'));
  lock.version = next;
  if (lock.packages && lock.packages['']) {
    lock.packages[''].version = next;
  }
  fs.writeFileSync(lockFile, JSON.stringify(lock, null, 2) + '\n');
}

const versionFile = path.join(root, 'public', 'sim', 'version.js');
const source = fs.readFileSync(versionFile, 'utf8');
const updated = source.replace(/const VERSION = '[^']*';/, `const VERSION = '${next}';`);
if (updated === source) {
  console.error('VERSION not found in public/sim/version.js');
  process.exit(1);
}
fs.writeFileSync(versionFile, updated);

console.log(`GnuHL ${major}.${minor}.${patch} -> ${next}. Add a line to CHANGELOG.md.`);
