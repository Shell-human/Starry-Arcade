// Build the server adapter and the three browser-side helpers. The local
// source tree already excludes unused coaching exports and model assets.
const { buildSync } = require('esbuild');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const web = path.resolve(__dirname, '../../static/packs/desk');
const license = fs.readFileSync(path.join(web, 'LICENSE.txt'), 'utf8').trimEnd();
const banner = { js: '/*! DeskPark https://github.com/solitern/DeskPark\n' + license + '\n*/' };
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'starry-desk-'));

try {
  fs.cpSync(path.join(__dirname, 'src'), path.join(work, 'src'), { recursive: true });
  // Use stable module labels for deterministic bundles across platforms.
  let entry = fs.readFileSync(path.join(__dirname, 'bridge.ts'), 'utf8');
  for (const name of ['chess', 'sichuan']) {
    const base = './src/games/' + name;
    fs.copyFileSync(path.join(work, base, 'index.ts'), path.join(work, base, 'slim.ts'));
    entry = entry.replace("'" + base + "'", "'" + base + "/slim'");
  }
  fs.writeFileSync(path.join(work, 'entry.ts'), entry);
  const shared = { absWorkingDir: work, bundle: true, banner, logLevel: 'info' };
  buildSync({
    ...shared,
    entryPoints: ['entry.ts'],
    platform: 'node',
    target: 'node18',
    format: 'cjs',
    outfile: path.join(__dirname, 'engine.cjs'),
  });
  const browser = {
    'guandan/patterns': 'patterns',
    'hexisle/geometry': 'geometry',
    'doudizhu/patterns': 'landlord',
  };
  for (const [file, out] of Object.entries(browser)) {
    buildSync({
      ...shared,
      entryPoints: ['src/games/' + file + '.ts'],
      target: 'es2020',
      format: 'esm',
      outfile: path.join(web, out + '.js'),
    });
  }
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
