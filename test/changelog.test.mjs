import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  addedNames, changelogMatches, generateChangelog, landmarkNameFromSource, parseGithubRemote,
  pullRequestNumber, renderChangelog, writeChangelog,
} from '../tools/changelog.mjs';

function git(cwd, ...args) { return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim(); }

function landmarkFile(name) {
  return `export const meta = { name: '${name}', lon: 0, lat: 0, front: 0 };\nexport function build() {}\n`;
}

function tempRepo() {
  const root = mkdtempSync(join(tmpdir(), 'odc-changelog-'));
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.name', 'Test');
  git(root, 'config', 'user.email', 'test@example.com');
  git(root, 'remote', 'add', 'upstream', 'git@github.com:gregmiller00/open-dc.git');
  mkdirSync(join(root, 'landmarks'));
  return root;
}

function commitCity(root, message, landmarks, regions) {
  writeFileSync(join(root, 'regions.json'), `${JSON.stringify(regions.map((name) => ({ id: name, name })), null, 2)}\n`);
  for (const name of landmarks) {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '');
    writeFileSync(join(root, 'landmarks', `${id}.mjs`), landmarkFile(name));
  }
  git(root, 'add', 'landmarks', 'regions.json');
  git(root, 'commit', '-q', '-m', message);
}

test('pull request numbers come from merge subjects and from (#N)', () => {
  assert.equal(pullRequestNumber('Merge pull request #12 from gregmiller00/wheel'), 12);
  assert.equal(pullRequestNumber('Add the wheel (#46)'), 46);
  assert.equal(pullRequestNumber('Add the wheel'), undefined);
});

test('GitHub remotes parse owner and repo', () => {
  assert.deepEqual(parseGithubRemote('git@github.com:gregmiller00/open-dc.git'), { owner: 'gregmiller00', repo: 'open-dc' });
});

test('landmark names come from meta.name', () => {
  assert.equal(landmarkNameFromSource(landmarkFile('National Air and Space Museum')), 'National Air and Space Museum');
  assert.equal(landmarkNameFromSource('export function build() {}'), '');
});

test('added names are the new ones, sorted', () => {
  assert.deepEqual(addedNames(['B'], ['A', 'B', 'C']), ['A', 'C']);
});

test('a parent with no names and a child that adds two landmarks and one region', () => {
  const root = tempRepo();
  commitCity(root, 'Start', [], []);
  commitCity(root, 'Merge pull request #12 from gregmiller00/mall', ['Lincoln Memorial', 'Washington Monument'], ['The Mall']);
  const text = generateChangelog(root);
  assert.match(text, /From \[pull request #12\]\(https:\/\/github.com\/gregmiller00\/open-dc\/pull\/12\)/);
  assert.match(text, /### Landmarks\n\n- Lincoln Memorial\n- Washington Monument/);
  assert.match(text, /### Regions\n\n- The Mall/);
  assert.equal((text.match(/^## /gm) || []).length, 1);
});

test('a later commit that adds nothing does not start a section', () => {
  const root = tempRepo();
  commitCity(root, 'Merge pull request #1 from gregmiller00/start', ['Lincoln Memorial'], []);
  writeFileSync(join(root, 'note.txt'), 'no catalog change\n');
  git(root, 'add', 'note.txt');
  git(root, 'commit', '-q', '-m', 'Fix a crash');
  const text = generateChangelog(root);
  assert.equal((text.match(/^## /gm) || []).length, 1);
  assert.doesNotMatch(text, /Fix a crash/);
});

test('--check fails when the file is stale and passes when it matches', () => {
  const root = tempRepo();
  commitCity(root, 'Merge pull request #2 from gregmiller00/sign', ['Lincoln Memorial'], []);
  assert.equal(changelogMatches(root), false);
  writeChangelog(root);
  assert.equal(changelogMatches(root), true);
  writeFileSync(join(root, 'CHANGELOG.md'), '# Changelog\n\nstale\n');
  assert.equal(changelogMatches(root), false);
});

test('files whose names start with _ are not landmarks', () => {
  const root = tempRepo();
  writeFileSync(join(root, 'landmarks/_test.mjs'), landmarkFile('Kit test'));
  writeFileSync(join(root, 'landmarks/lincoln.mjs'), landmarkFile('Lincoln Memorial'));
  writeFileSync(join(root, 'regions.json'), '[]\n');
  git(root, 'add', 'landmarks', 'regions.json');
  git(root, 'commit', '-q', '-m', 'Merge pull request #3 from gregmiller00/kit');
  const text = generateChangelog(root);
  assert.match(text, /Lincoln Memorial/);
  assert.doesNotMatch(text, /Kit test/);
});

test('renderChangelog omits empty sections', () => {
  const text = renderChangelog([
    { heading: 'Unreleased', from: 'Not yet on main.', landmarks: [], regions: [] },
    { heading: '1 January 2026', from: 'From commit abc.', landmarks: ['Wheel'], regions: [] },
  ]);
  assert.doesNotMatch(text, /Unreleased/);
  assert.match(text, /### Landmarks/);
  assert.doesNotMatch(text, /### Regions/);
});
