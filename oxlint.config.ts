import common from '@active-book/common/oxlint';

export default {
  ...common,
  ignorePatterns: [
    ...common.ignorePatterns,
    'tests/fixtures/multipage-book/library/**',
  ],
};
