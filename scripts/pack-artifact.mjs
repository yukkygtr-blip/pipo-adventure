// Builds dist-artifact/ for claude.ai Artifacts: .glb/.hdr become base64 .txt files.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist-artifact';
execSync(`npx vite build --outDir ${out} --emptyOutDir`, { stdio: 'inherit', env: { ...process.env, VITE_PACKED: '1' } });
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
for (const f of walk(out)) {
  if (/\.(glb|hdr)$/.test(f)) {
    writeFileSync(f + '.b64.txt', readFileSync(f).toString('base64'));
    rmSync(f);
  }
}
