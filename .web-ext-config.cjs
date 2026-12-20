// Packaging config for `npx web-ext build`.
// The extension has no build step: the zip is the source tree minus
// everything that is not shipped at runtime. Only the files the extension
// loads at runtime belong in the archive (manifest, js, html, _locales, icons).
module.exports = {
  artifactsDir: 'releases',
  ignoreFiles: [
    'tests',
    'tests/**',
    'scripts',
    'scripts/**',
    'img',
    'img/**',
    'AGENTS.md',
    'opencode.json',
    'README.md',
    'CONTRIBUTING.md',
    'CODE_OF_CONDUCT.md',
    'CHANGELOG.md',
    'RELEASE.md',
    'LICENSE',
    '.github/**',
  ],
  build: {
    overwriteDest: true,
  },
};
