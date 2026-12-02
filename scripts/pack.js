#!/usr/bin/env node
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
const version = manifest.version || '0.0.0';
const distDir = path.join(root, 'dist');
const outZip = path.join(distDir, `x-copilot-v${version}.zip`);

console.log(`▶ Running test suite before packaging v${version}...`);
execFileSync('npm', ['test'], { cwd: root, stdio: 'inherit' });

fs.mkdirSync(distDir, { recursive: true });
if (fs.existsSync(outZip)) fs.unlinkSync(outZip);

const runtimeEntries = [
  'manifest.json',
  'background.js',
  'content.js',
  'popup.html',
  'popup.js',
  'styles.css',
  'lib/',
  'icons/'
];

console.log(`▶ Building clean release archive: ${path.relative(root, outZip)}`);
execFileSync('zip', ['-r', outZip, ...runtimeEntries, '-x', '*.DS_Store'], {
  cwd: root,
  stdio: 'inherit'
});

console.log(`✓ Package ready: ${outZip}`);
