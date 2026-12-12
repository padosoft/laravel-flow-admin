import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'package.json'), 'utf8'));

describe('npm metadata', () => {
  it('is release-ready', () => {
    expect(pkg.name).toBe('@padosoft/flow-studio');
    expect(pkg.version).toMatch(/^1\.\d+\.\d+$/);
    expect(pkg.license).toBe('Apache-2.0');
    expect(pkg.publishConfig.registry).toBe('https://npm.pkg.github.com');
    expect(pkg.peerDependencies.react).toBe('^19.0.0');
    expect(pkg.peerDependencies['react-dom']).toBe('^19.0.0');
    expect(pkg.files).toEqual(['dist']);
    expect(pkg.exports['./style.css']).toBeDefined();
    expect(pkg.private).not.toBe(true);
  });
});
