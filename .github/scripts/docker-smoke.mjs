import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { setTimeout } from 'node:timers/promises';

const image = process.argv[2];
assert.ok(image, 'Pass the Docker image to test');
const container = `cashgap-ci-${process.pid}`;
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8' }).trim();
const port = '6127';
let started = false;

try {
  docker('run', '--detach', '--name', container, '--publish', `127.0.0.1::${port}`, image);
  started = true;
  docker('exec', container, 'nginx', '-t');
  const base = `http://${docker('port', container, `${port}/tcp`)}/`;

  let home;
  for (let attempt = 0; attempt < 20; attempt++) {
    try {
      home = await fetch(base, { signal: AbortSignal.timeout(2_000) });
      if (home.ok) break;
    } catch {
      // The listener may still be starting.
    }
    await setTimeout(500);
  }
  assert.equal(home?.status, 200, 'The container must serve the homepage');
  assert.match(home.headers.get('cache-control') ?? '', /no-cache/);
  const html = await home.text();
  assert.match(html, /<div id="root"><\/div>/);

  const assets = [...html.matchAll(/(?:src|href)="(\.\/(?:assets\/[^"]+|favicon\.png))"/g)].map(match => match[1]);
  const contentTypes = { js: /javascript/, css: /text\/css/, png: /image\/png/ };
  for (const extension of Object.keys(contentTypes)) {
    assert.ok(assets.some(path => path.endsWith(`.${extension}`)), `Homepage must reference a .${extension} file`);
  }
  for (const path of assets) {
    const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(5_000) });
    assert.equal(response.status, 200, `Asset must be served: ${path}`);
    assert.match(response.headers.get('content-type') ?? '', contentTypes[path.split('.').at(-1)]);
    assert.ok((await response.arrayBuffer()).byteLength > 0, `Asset must not be empty: ${path}`);
    if (path.startsWith('./assets/')) assert.match(response.headers.get('cache-control') ?? '', /immutable/);
  }

  const missing = await fetch(new URL('assets/missing.js', base), { signal: AbortSignal.timeout(2_000) });
  assert.equal(missing.status, 404, 'Missing assets must return 404');
  console.log('CashGap container homepage, bundles and favicon passed');
} catch (error) {
  if (started) {
    try { console.error(docker('logs', container)); } catch { /* Preserve the original failure. */ }
  }
  throw error;
} finally {
  if (started) {
    try { docker('rm', '--force', container); } catch { /* Preserve the original failure. */ }
  }
}
