import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Doc-drift guardrail: file names and code names in CLAUDE.md must exist in src/.
const SRC = import.meta.dirname;
const doc = fs.readFileSync(path.join(SRC, '../CLAUDE.md'), 'utf8');
const files = fs.readdirSync(SRC, { recursive: true, encoding: 'utf8' });
const fileNames = new Set(files.map((file) => path.basename(file)));
const source = files
  .filter((file) => /\.ts$/.test(file) && !file.endsWith('.test.ts'))
  .map((file) => fs.readFileSync(path.join(SRC, file), 'utf8'))
  .join('\n');

const unique = (pattern: RegExp) => [...new Set([...doc.matchAll(pattern)].map((match) => match[1]))];

describe('CLAUDE.md', () => {
  it.each(unique(/([\w-]+(?:\.\w+)*\.ts)\b/g))('names a file that exists: %s', (name) => {
    expect(fileNames).toContain(name);
  });

  it.each(unique(/`(\w+)(?:\(\))?`/g))('names code that exists: %s', (name) => {
    expect(source).toMatch(new RegExp(`\\b${name}\\b`));
  });
});
