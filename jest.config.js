const { WITHOUT_SUITE_YET } = require('./ci-cd/check-package-suites.js');

/**
 * Packages excluded from coverage, derived rather than restated.
 *
 * Requirement 112 §6 says the debt register and the coverage exclusions are the
 * same list. Writing that list twice makes it true only until someone edits one
 * of them, and the copy that drifts is the one that keeps reporting a number
 * nobody checks. So the register in `check-package-suites.js` is the source, and
 * this is generated from it: a package gains a suite, its entry goes, and it
 * starts being measured in the same commit.
 *
 * `sonar-project.properties` cannot require JavaScript, so its copy stays
 * hand-written — and `packages:check-suites` fails when the two disagree, in
 * either direction.
 */
const packagesWithoutSuites = Object.keys(WITHOUT_SUITE_YET);
const packageCoverageIgnorePattern = packagesWithoutSuites.length > 0
  ? [`<rootDir>/packages/(${packagesWithoutSuites.join('|')})/`]
  : [];

const nodeMajor = Number(process.versions.node.split('.')[0]);
const unsupportedRuntimeIgnorePatterns = nodeMajor > 22
  ? [
    '<rootDir>/apps/backend-template/test/integration/Restify/',
    '<rootDir>/apps/backend-template/test/integration/mutex/redis.restify.test.ts'
  ]
  : [];
const redisIntegrationIgnorePatterns = process.env.RUN_REDIS_INTEGRATION
  ? []
  : [
    '<rootDir>/apps/backend-template/test/integration/mutex/',
    '<rootDir>/apps/backend-template/test/integration/realtime/socketio.redis-streams.multi-instance.test.ts'
  ];

module.exports = {
  preset: 'ts-jest',
  /**
   * JavaScript sources are transformed too, not only TypeScript — see
   * `ci-cd/jest/javascript-transformer.js` for why it needs to be a transformer
   * of our own rather than ts-jest directly.
   *
   * `transformIgnorePatterns` still keeps node_modules out, so this applies to
   * first-party JavaScript only.
   */
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {}],
    '^.+\\.m?js$': '<rootDir>/ci-cd/jest/javascript-transformer.js'
  },
  transformIgnorePatterns: [
    // ESM-only packages hoisted under `.bun/` that Jest still `require()`s via
    // Fastify / light-my-request. Flat overrides for these break nested Express 4
    // (LoopBack/Sails); transforming them is the Jest-side fix instead.
    '<rootDir>/node_modules/(?!\\.bun/(uuid@|content-disposition@|cookie@))'
  ],
  verbose: true,
  detectOpenHandles: true,
  collectCoverage: true,
  coverageDirectory: 'coverage',
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@service-management-api/(.*)$': '<rootDir>/apps/service-management-api/src/$1',
    '@src/(.*)$': '<rootDir>/apps/backend-template/src/$1',
    '@seed/(.*)$': '<rootDir>/apps/backend-template/seed/$1',
    '@test/(.*)$': '<rootDir>/apps/backend-template/test/$1',
    // Deep imports first: '@jumentix/<pkg>/<path>' resolves into the package
    // source tree, mirroring the tsconfig `paths` the Bun side reads. The
    // root-only rule below cannot express that ('$1' would swallow the
    // subpath), so without this rule every deep import misses `src/`.
    '^@jumentix/([^/]+)/(.+)$': '<rootDir>/packages/$1/src/$2',
    '@jumentix/(.*)$': '<rootDir>/packages/$1/src',
  },
  testPathIgnorePatterns: [
    ...unsupportedRuntimeIgnorePatterns,
    ...redisIntegrationIgnorePatterns,
    // The contract suite loads the package's ESLint 9. Root Jest resolves
    // ESLint 8 and cannot follow the `.js` specifiers in the TypeScript
    // source. `config-eslint:test` runs it under Bun. `test:coverage` globs
    // `packages/[^/]+/test`, so without this ignore the coverage job fails
    // on files the task gate already runs elsewhere (JUM-7).
    '<rootDir>/packages/config-eslint/test/'
  ],
  // Entries are REGEXES, not globs: an unescaped leading dot matches any
  // character, so '.build' silently excluded every path containing '<x>build'
  // — including first-party test files named *build*.test.ts (found when
  // ci-cd/test/build-workspace-packages.test.ts was never discovered, JUM-871).
  // Scope the dot-directories to the repo root and escape the dot. ('dist'
  // stays a bare substring on purpose: it also keeps node_modules build
  // output out of the haste crawl.)
  modulePathIgnorePatterns: ['dist', '<rootDir>/\\.build', '<rootDir>/\\.serverless', '<rootDir>/\\.resources'],
  coveragePathIgnorePatterns: [
    // packages/ is excluded except cana/src, which this epic added with 293 tests.
    // Sonar reads this lcov, so an excluded path reports as 0% covered on new code
    // — a package with a full suite looked untested. dist/ stays out: measuring a
    // build artifact says nothing about the source it came from (JUM-578).
    // Derived from WITHOUT_SUITE_YET above: only packages that still owe a suite
    // are excluded. Everything else is measured, which is what Requirement 112
    // §1 means by "at the project's 99% standard".
    ...packageCoverageIgnorePattern,
    // dist/ stays out regardless: measuring a build artifact says nothing about
    // the source it came from (JUM-578).
    '<rootDir>/packages/[^/]+/dist/',
    // cana is measured by the browser run, not here (Requirement 112 §4). Four
    // Node suites still cover parts of it — packaging, protocol, storage and the
    // durability policy — and their partial view of a package whose tests live
    // in a browser would report as a gap rather than as the slice it is.
    // `ci-cd/check-coverage-thresholds.js` reads `coverage/browser` for it.
    '<rootDir>/packages/cana/src/',
    '<rootDir>/packages/[^/]+/test/',
    // Test fixtures and helpers are instruments, not product coverage subjects.
    '<rootDir>/apps/backend-template/test/',
    '<rootDir>/apps/service-management/test/',
    '<rootDir>/apps/service-management-api/test/',
    // apps/frontend/template/ is the vendored CoreUI demo seed, not a product
    // coverage subject: apps/frontend/AGENTS.md forbids editing it, and the
    // frontend's own coverage run (`coverage/frontend`) does not measure it.
    // The patch-coverage checker reads this same list (JUM-821).
    '<rootDir>/apps/frontend/template/',
    // packages/cli-init/templates/ are generator seeds copied into new apps,
    // not executed by Jest. Same false-green trap as apps/frontend/template/
    // (proven by #486 patch coverage on bindOnlineReplay in the frontend seed).
    '<rootDir>/packages/cli-init/templates/',
    // ci-cd is excluded from coverage wholesale, with named opt-ins. Sonar reads
    // this same lcov, so a new ci-cd file that is not listed here reports as 0%
    // covered on new code and fails the quality gate even when it has tests.
    // Keep this list and the suites under ci-cd/test/ in step.
    '<rootDir>/ci-cd/(?!(lib/mapped-suites|lib/build-artifact-source-map|check-canonical-integrations|check-bun-version|check-commit-authorship|check-coverage-thresholds|check-dependency-override-integrity|check-package-suites|merge-coverage-reports|run-full-test-matrix|run-suite|build-workspace-packages)\\.js$)',
    '<rootDir>/apps/backend-template/src/modules/Users/adapters/out/persistence/UserDataRepository.ts',
    '<rootDir>/apps/backend-template/src/modules/Users/adapters/out/persistence/OrganizationDataRepository.ts'
  ],
  // `ci-cd/check-coverage-thresholds.js` is the authority (Requirement 110); this
  // block is a fail-fast inner guard so a coverage run stops before the scan.
  coverageThreshold: {
    global: {
      // JUM-681: 98, matching the authority. This inner guard has no exception
      // mechanism, so the runs that enforce it pass `--coverageThreshold='{}'`
      // and defer to the checker, which holds the floor.
      branches: 98,
      functions: 98,
      lines: 98,
      statements: 98
    }
  },
  setupFiles: ["./ci-cd/loadEnvironment.js"],
};
