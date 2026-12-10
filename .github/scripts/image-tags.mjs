import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

function parseVersion(version) {
  const match = /^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/.exec(version);
  if (!match || match[0] !== version || version.length > 128) return null;
  const prerelease = match[4];
  if (prerelease?.split('.').some(part => /^0[0-9]+$/.test(part))) return null;
  return { numbers: match.slice(1, 4).map(BigInt), prerelease };
}

export function imageTags({ image, version, commit, knownVersions }) {
  const current = parseVersion(version);
  if (!current) throw new Error(`Invalid version: ${version}. Use v1.0.0 or v1.0.0-beta.1.`);

  const tags = [`${image}:${version}`, `${image}:sha-${commit}`];
  const hasNewerStable = knownVersions.some(tag => {
    const candidate = parseVersion(tag);
    if (!candidate || candidate.prerelease) return false;
    const firstDifference = candidate.numbers.findIndex((part, index) => part !== current.numbers[index]);
    return firstDifference >= 0 && candidate.numbers[firstDifference] > current.numbers[firstDifference];
  });
  if (!current.prerelease && !hasNewerStable) tags.push(`${image}:latest`);
  return tags;
}

if (import.meta.main) {
  const { IMAGE_NAME: image, VERSION: version, GITHUB_OUTPUT: output } = process.env;
  if (!image || !version || !output) throw new Error('IMAGE_NAME, VERSION and GITHUB_OUTPUT are required');
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const commit = git('rev-parse', 'HEAD');
  const knownVersions = git('tag', '--list', 'v*').split(/\r?\n/);
  const tags = imageTags({ image, version, commit, knownVersions });
  appendFileSync(output, `commit=${commit}\ntags<<CASHGAP_TAGS\n${tags.join('\n')}\nCASHGAP_TAGS\n`);
}
