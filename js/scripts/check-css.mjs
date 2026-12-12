#!/usr/bin/env node
// Fails when a literal colour (#hex, rgb(), rgba(), hsl(), hsla()) appears in
// src/**/*.{css,ts,tsx} outside src/theme/theme.css. Theming goes through --fs-* variables.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const root = join(import.meta.dirname, '..', 'src');
const allowed = join(root, 'theme', 'theme.css');
const pattern = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g;
const skip = (path) => /\.(test|stories)\.tsx?$|\.test-d\.ts$/.test(path) || path.includes(`${sep}fixtures${sep}`);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else if (/\.(css|tsx?)$/.test(name)) yield path;
  }
}

const offences = [];
for (const file of walk(root)) {
  if (file === allowed || skip(file)) continue;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      for (const m of line.matchAll(pattern)) offences.push(`${relative(process.cwd(), file)}:${i + 1}: ${m[0]}`);
    });
}

if (offences.length > 0) {
  console.error('Literal colours outside src/theme/theme.css:\n' + offences.join('\n'));
  process.exit(1);
}
console.log('check:css OK');
