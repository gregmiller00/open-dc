import { build } from 'esbuild'; import { fileURLToPath } from 'url'; import path from 'path'; import fs from 'fs';
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const bundle = (o = {}) => build({ entryPoints: [ROOT + '/src/main.js'], bundle: true, format: 'esm', write: false, sourcemap: o.min ? false : 'inline', minify: !!o.min, target: 'es2022', logLevel: 'silent', loader: { '.glsl': 'text' }, absWorkingDir: ROOT });

// node tools/build.mjs [out]   static copy for any web host: page, minified script and data. The out folder must not exist, be empty, or be an earlier build.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = path.resolve(process.argv[2] || ROOT + '/dist'), mark = out + '/.nojekyll'; if (ROOT === out || ROOT.startsWith(out + path.sep) || fs.existsSync(out) && fs.readdirSync(out).length && !fs.existsSync(mark)) { console.error('Will not overwrite ' + out); process.exit(1); }
  const js = (await bundle({ min: true })).outputFiles[0].contents; fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(ROOT + '/public', out, { recursive: true, filter: f => !/[\\/](bldtest|bldrec_test\.bin|_test\.[^\\/]*|\.DS_Store|[^\\/]*\.tmp)$/.test(f) });
  fs.writeFileSync(mark, ''); fs.writeFileSync(out + '/app.js', js); for (const f of ['index.html', 'LICENSE', 'DATA_LICENSES.md', 'THIRD_PARTY_NOTICES.txt', 'CHANGELOG.md']) if (fs.existsSync(ROOT + '/' + f)) fs.copyFileSync(ROOT + '/' + f, out + '/' + f);
  let n = 0, b = 0, big = [0, '']; const walk = d => { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = d + '/' + f.name; if (f.isDirectory()) walk(p); else { const s = fs.statSync(p).size; n++; b += s; if (s > big[0]) big = [s, path.relative(out, p)]; } } }; walk(out);
  console.log(`${path.relative(process.cwd(), out) || out}: ${n} files, ${(b / 1e6).toFixed(0)} MB, script ${(js.length / 1e6).toFixed(1)} MB, largest ${big[1]} ${(big[0] / 1e6).toFixed(1)} MB`);
}
