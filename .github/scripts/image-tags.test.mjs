import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageTags } from './image-tags.mjs';

const image = 'maretu01/cashgap';
const commit = 'c'.repeat(40);

test('the newest stable version publishes version, commit and latest tags', () => {
  assert.deepEqual(imageTags({ image, commit, version: 'v1.10.0', knownVersions: ['v1.9.0', 'v1.11.0-rc.1', 'vtest'] }), [
    `${image}:v1.10.0`, `${image}:sha-${commit}`, `${image}:latest`,
  ]);
});

test('an older stable version and a prerelease each leave latest in place', () => {
  for (const version of ['v1.9.0', 'v2.0.0-rc.1']) {
    assert.deepEqual(imageTags({ image, commit, version, knownVersions: ['v1.10.0'] }), [
      `${image}:${version}`, `${image}:sha-${commit}`,
    ]);
  }
});

test('invalid release tags cannot be used as Docker tags', () => {
  for (const version of ['v1.0', 'v01.0.0', 'v1.0.0-01', 'v1.0.0+build', 'v1.0.0\n', `v1.0.0-${'a'.repeat(122)}`]) {
    assert.throws(() => imageTags({ image, commit, version, knownVersions: [] }), /Invalid version/);
  }
});
