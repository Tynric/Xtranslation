const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('manifest.json has expected extension name and valid structure', () => {
  const manifestPath = path.join(__dirname, '..', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'X-Copilot');
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.deepEqual(manifest.permissions, ['storage', 'downloads']);
  assert.ok(!manifest.permissions.includes('activeTab'), 'unused activeTab permission must not be requested');
  assert.ok(manifest.host_permissions.includes('<all_urls>'), '<all_urls> is required for captureVisibleTab');
  assert.deepEqual(manifest.content_scripts[0].js, ['lib/core.js', 'lib/cruise.js', 'content.js']);
  assert.ok(manifest.icons && manifest.icons['128'], '128px icon must be declared');
  assert.ok(
    fs.existsSync(path.join(__dirname, '..', manifest.icons['128'])),
    '128px icon file must exist'
  );
});
