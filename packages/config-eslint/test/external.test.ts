import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { fixturesRoot } from './helpers';

const EXTERNAL = `${fixturesRoot()}external`;

function eslintEntrypoint(): string {
  // eslint's exports map does not expose ./bin/eslint.js; resolve the package
  // entry and walk to the bin sibling (works under bun test and Jest).
  // The package pins ESLint 9. The repo root stays on ESLint 8 until the
  // measured cutover, so this fixture must run the package's own binary.
  const packageRequire = createRequire(join(__dirname, '..', 'package.json'));
  return join(packageRequire.resolve('eslint'), '..', '..', 'bin', 'eslint.js');
}

function runEslint(target: string): { status: number | null; output: string } {
  const result = spawnSync(process.execPath, [eslintEntrypoint(), target], {
    cwd: EXTERNAL,
    encoding: 'utf8'
  });
  return {
    status: result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`
  };
}

/**
 * External-consumption test (JUM-7): a throwaway project outside the
 * monorepo's path aliases imports the built `@jumentix/config-eslint`
 * through normal node resolution and lints a positive and a negative sample.
 */
describe('external consumption', () => {
  // ESLint 9 cold start on the external fixture is several seconds. The
  // default 5s budget fails when the task gate is already busy.
  it('positive sample passes lint', () => {
    expect.hasAssertions();
    const ok = runEslint('src/ok.ts');
    expect(ok.output).toBe('');
    expect(ok.status).toBe(0);
  }, 20000);

  it('negative sample fails lint with no-console', () => {
    expect.hasAssertions();
    const bad = runEslint('src/bad.ts');
    expect(bad.status).toBe(1);
    expect(bad.output).toContain('no-console');
  }, 20000);
});
