// With a Developer ID certificate available (CSC_LINK or CSC_NAME) the Mac build is signed, and
// notarized when Apple's credentials are set. Without one it is signed ad hoc, for local use.
const signed = Boolean(process.env.CSC_LINK || process.env.CSC_NAME)

module.exports = {
  appId: 'com.miunit.awake',
  productName: 'Miunit Awake',
  directories: { output: 'release', buildResources: 'assets' },
  files: ['dist/**', 'assets/**'],
  electronLanguages: ['en'],
  icon: 'assets/icon.png',
  mac: {
    category: 'public.app-category.utilities',
    target: [{ target: 'dmg', arch: ['arm64', 'x64'] }],
    artifactName: 'Miunit-Awake-${version}-mac-${arch}.${ext}',
    ...(signed ? { hardenedRuntime: true } : { identity: '-', hardenedRuntime: false }),
  },
  win: {
    icon: 'assets/icon.ico',
    // The installer needs Windows, or a Mac with Rosetta. A Mac builds a zip to unpack and run.
    target: [{ target: process.platform === 'win32' ? 'nsis' : 'zip', arch: ['x64'] }],
    artifactName: 'Miunit-Awake-${version}-windows-${arch}.${ext}',
  },
}
