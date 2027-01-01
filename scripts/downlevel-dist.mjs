import fs from 'fs';
import path from 'path';
import { transformSync } from 'esbuild';

const assetsDir = path.resolve('dist/assets');
for (const name of fs.readdirSync(assetsDir)) {
  if (!name.endsWith('.js')) continue;
  const file = path.join(assetsDir, name);
  const src = fs.readFileSync(file, 'utf8');
  const out = transformSync(src, { target: 'es2015', format: 'esm', legalComments: 'none' });
  if (out.code !== src) fs.writeFileSync(file, out.code);
  console.log('downleveled', name);
}
