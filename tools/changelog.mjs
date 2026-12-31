// Rebuilds CHANGELOG.md from landmarks/*.mjs and regions.json across first-parent history.
// `npm run changelog` writes the file. `npm run changelog -- --check` exits 1 if it would change.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const REGIONS_PATH = 'regions.json';

export function repoRoot() {
  return join(dirname(fileURLToPath(import.meta.url)), '..');
}

export function pullRequestNumber(subject) {
  const merge = /Merge pull request #(\d+)/i.exec(subject);
  if (merge) return Number(merge[1]);
  const paren = /\(#(\d+)\)/.exec(subject);
  if (paren) return Number(paren[1]);
}

export function parseGithubRemote(url) {
  const match = /(?:github\.com[:/])([^/]+)\/([^/]+)$/.exec(url.trim().replace(/\.git$/, ''));
  if (!match) return;
  return { owner: match[1], repo: match[2] };
}

export function formatUtcDate(unixSeconds) {
  const date = new Date(unixSeconds * 1000);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function landmarkNameFromSource(source) {
  const match = /\bname:\s*['"]([^'"]+)['"]/.exec(source);
  return match?.[1]?.trim() || '';
}

export function namesFromRegions(value) {
  if (!Array.isArray(value)) return [];
  const names = [];
  const seen = new Set();
  for (const item of value) {
    const name = item && typeof item.name === 'string' ? item.name.trim() : '';
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

export function addedNames(previous, next) {
  const have = new Set(previous);
  return next.filter((name) => !have.has(name)).sort((a, b) => a.localeCompare(b));
}

export function renderChangelog(sections) {
  const parts = [
    '# Changelog',
    '',
    'Named landmarks and walkable regions added to the city. Newest first. Other changes live in the git history.',
  ];
  for (const section of sections) {
    if (section.landmarks.length === 0 && section.regions.length === 0) continue;
    parts.push('', `## ${section.heading}`, '', section.from);
    if (section.landmarks.length > 0) {
      parts.push('', '### Landmarks', '');
      for (const name of section.landmarks) parts.push(`- ${name}`);
    }
    if (section.regions.length > 0) {
      parts.push('', '### Regions', '');
      for (const name of section.regions) parts.push(`- ${name}`);
    }
  }
  parts.push('');
  return parts.join('\n');
}

function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

export function githubSite(root) {
  for (const remote of ['upstream', 'origin']) {
    try {
      const parsed = parseGithubRemote(git(root, 'remote', 'get-url', remote));
      if (parsed) return parsed;
    } catch { /* try the next remote */ }
  }
  return { owner: 'gregmiller00', repo: 'open-dc' };
}

function isLandmarkFile(path) {
  const base = path.split('/').pop();
  return !!base && path.replace(/\\/g, '/').startsWith('landmarks/') && base.endsWith('.mjs') && !base.startsWith('_');
}

function landmarkAt(root, rev, path) {
  try {
    return landmarkNameFromSource(git(root, 'show', `${rev}:${path}`));
  } catch {
    return '';
  }
}

function regionsAt(root, rev) {
  try {
    return namesFromRegions(JSON.parse(git(root, 'show', `${rev}:${REGIONS_PATH}`)));
  } catch {
    return [];
  }
}

function uniqueSorted(names) {
  return [...new Set(names.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function catalogFromState(landmarkByFile, regions) {
  return { landmarks: uniqueSorted([...landmarkByFile.values()]), regions: uniqueSorted(regions) };
}

function loadAllLandmarks(root, rev, landmarkByFile) {
  landmarkByFile.clear();
  let files;
  try {
    files = git(root, 'ls-tree', '--name-only', `${rev}:landmarks`).split('\n').filter(Boolean);
  } catch {
    return;
  }
  for (const file of files) {
    const path = file.includes('/') ? file : `landmarks/${file}`;
    if (!isLandmarkFile(path)) continue;
    const name = landmarkAt(root, rev, path);
    if (name) landmarkByFile.set(path, name);
  }
}

function landmarksOnDisk(root) {
  let files;
  try {
    files = git(root, 'ls-files', 'landmarks/*.mjs').split('\n').filter(Boolean);
  } catch {
    return [];
  }
  const names = [];
  const seen = new Set();
  for (const file of files) {
    const base = file.split('/').pop();
    if (!base || base.startsWith('_')) continue;
    if (!existsSync(join(root, file))) continue;
    const name = landmarkNameFromSource(readFileSync(join(root, file), 'utf8'));
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

function regionsOnDisk(root) {
  const path = join(root, REGIONS_PATH);
  if (!existsSync(path)) return [];
  try {
    return namesFromRegions(JSON.parse(readFileSync(path, 'utf8')));
  } catch {
    return [];
  }
}

function fromLine(site, subject, sha) {
  const number = pullRequestNumber(subject);
  const base = `https://github.com/${site.owner}/${site.repo}`;
  if (number !== undefined) return `From [pull request #${number}](${base}/pull/${number}).`;
  const short = sha.slice(0, 7);
  return `From commit [${short}](${base}/commit/${sha}).`;
}

export function generateChangelog(root) {
  const site = githubSite(root);
  const shas = git(root, 'rev-list', '--first-parent', '--reverse', 'HEAD').split('\n').filter(Boolean);
  const sections = [];
  const landmarkByFile = new Map();
  let regionNames = [];
  let previous = { landmarks: [], regions: [] };
  let parent = '';
  for (const sha of shas) {
    const subject = git(root, 'log', '-1', '--format=%s', sha);
    const unix = Number(git(root, 'log', '-1', '--format=%at', sha));
    if (!parent) {
      loadAllLandmarks(root, sha, landmarkByFile);
      regionNames = regionsAt(root, sha);
    } else {
      let changed = '';
      try {
        changed = git(root, 'diff', '--name-status', parent, sha, '--', 'landmarks', REGIONS_PATH);
      } catch {
        changed = '';
      }
      for (const line of changed.split('\n').filter(Boolean)) {
        const tab = line.indexOf('\t');
        const code = tab === -1 ? line[0] : line.slice(0, tab).trim();
        const path = tab === -1 ? line.slice(1).trim() : line.slice(tab + 1).trim();
        if (path === REGIONS_PATH) {
          regionNames = regionsAt(root, sha);
          continue;
        }
        if (!isLandmarkFile(path)) continue;
        if (code.startsWith('D')) landmarkByFile.delete(path);
        else {
          const name = landmarkAt(root, sha, path);
          if (name) landmarkByFile.set(path, name);
          else landmarkByFile.delete(path);
        }
      }
    }
    const catalog = catalogFromState(landmarkByFile, regionNames);
    const landmarks = addedNames(previous.landmarks, catalog.landmarks);
    const regions = addedNames(previous.regions, catalog.regions);
    if (landmarks.length > 0 || regions.length > 0) {
      sections.push({ heading: formatUtcDate(unix), from: fromLine(site, subject, sha), landmarks, regions });
    }
    previous = catalog;
    parent = sha;
  }
  const disk = { landmarks: landmarksOnDisk(root), regions: regionsOnDisk(root) };
  const unreleased = {
    heading: 'Unreleased',
    from: 'Not yet on main.',
    landmarks: addedNames(previous.landmarks, disk.landmarks),
    regions: addedNames(previous.regions, disk.regions),
  };
  const newestFirst = sections.slice().reverse();
  if (unreleased.landmarks.length > 0 || unreleased.regions.length > 0) newestFirst.unshift(unreleased);
  return renderChangelog(newestFirst);
}

export function writeChangelog(root) {
  const text = generateChangelog(root);
  writeFileSync(join(root, 'CHANGELOG.md'), text);
  return text;
}

export function changelogMatches(root) {
  const path = join(root, 'CHANGELOG.md');
  if (!existsSync(path)) return false;
  return readFileSync(path, 'utf8') === generateChangelog(root);
}

const thisFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === thisFile) {
  const root = repoRoot();
  if (process.argv.includes('--check')) {
    if (!changelogMatches(root)) {
      console.error('CHANGELOG.md is stale. Run npm run changelog.');
      process.exit(1);
    }
  } else {
    writeChangelog(root);
  }
}
