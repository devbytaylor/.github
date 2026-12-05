import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const env = { ...process.env };
// Git hooks can export paths to the parent repository and its index.
for (const name of execFileSync('git', ['rev-parse', '--local-env-vars'], { encoding: 'utf8' }).trim().split('\n')) {
  delete env[name];
}

function verifyFixture(t, markdown) {
  const directory = mkdtempSync(join(tmpdir(), 'verify-docs-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  cpSync(join(root, 'package.json'), join(directory, 'package.json'));
  cpSync(join(root, 'scripts'), join(directory, 'scripts'), { recursive: true });
  symlinkSync(join(root, 'node_modules'), join(directory, 'node_modules'), 'dir');

  const options = { cwd: directory, env, encoding: 'utf8' };
  execFileSync('git', ['init', '--quiet', '--template='], options);
  writeFileSync(join(directory, 'fixture.md'), markdown);
  writeFileSync(join(directory, 'target file.md'), '# Existing heading\n');
  execFileSync('git', ['add', '--', 'fixture.md', 'target file.md'], options);

  const result = spawnSync('npm', ['run', 'verify:docs'], options);
  if (result.error) throw result.error;
  assert.equal(result.signal, null);
  return result;
}

const invalidFixtures = [
  {
    name: 'invalid Markdown',
    markdown: '# Fixture\n\n### Skipped heading level\n',
    diagnostic: 'fixture.md:3 MD001',
  },
  {
    name: 'invalid Mermaid',
    markdown: '# Fixture\n\n```mermaid\nflowchart TD\n  A -->\n```\n',
    diagnostic: 'fixture.md:3 Mermaid:',
  },
  {
    name: 'a missing repository-relative file',
    markdown: '# Fixture\n\n[Target](missing.md)\n',
    diagnostic: 'fixture.md has a broken repository link "missing.md"',
  },
  {
    name: 'a missing Markdown heading anchor',
    markdown: '# Fixture\n\n[Target](target%20file.md#missing-heading)\n',
    diagnostic: 'fixture.md has a broken Markdown anchor "target%20file.md#missing-heading"',
  },
];

for (const { name, markdown, diagnostic } of invalidFixtures) {
  test(`verify:docs rejects ${name}`, (t) => {
    const { status, stderr } = verifyFixture(t, markdown);
    assert.notEqual(status, 0, stderr);
    assert.ok(stderr.includes(diagnostic), `Expected ${diagnostic}\n${stderr}`);
  });
}

test('verify:docs accepts corrected Markdown, Mermaid, and a percent-encoded link', (t) => {
  const { status, stderr } = verifyFixture(t, [
    '# Fixture',
    '',
    '## Section',
    '',
    '```mermaid',
    'flowchart TD',
    '  A --> B',
    '```',
    '',
    '[Target](target%20file.md#existing-heading)',
    '',
  ].join('\n'));
  assert.equal(status, 0, stderr);
});
