const { execFileSync } = require('node:child_process')

// With a Developer ID certificate available (CSC_LINK or CSC_NAME) the Mac build is signed, and
// notarized when Apple's credentials are set. Without one it is signed ad hoc, for local use.
const signed = Boolean(process.env.CSC_LINK || process.env.CSC_NAME)

// Windows builds are signed with Azure Trusted Signing: signtool loads Microsoft's library, which
// reads the account from the metadata file and signs in to Azure from the environment or `az login`.
const {
  MIUNIT_WINDOWS_SIGNTOOL: signtool,
  MIUNIT_WINDOWS_SIGNING_DLIB: library,
  MIUNIT_WINDOWS_SIGNING_METADATA: metadata,
} = process.env
const signWindows = ({ path }) =>
  execFileSync(
    signtool,
    [
      ...['sign', '/v', '/fd', 'sha256', '/td', 'sha256'],
      ...['/tr', 'http://timestamp.acs.microsoft.com', '/dlib', library, '/dmdf', metadata, path],
    ],
    { stdio: 'inherit' },
  )

module.exports = {
  appId: 'com.miunit.awake',
  productName: 'Miunit Awake',
  directories: { output: 'release', buildResources: 'assets' },
  files: ['dist/**', 'assets/**'],
  electronLanguages: ['en'],
  icon: 'assets/icon.png',
  // The signed program runs this app only, not other scripts through Electron's Node.
  electronFuses: {
    runAsNode: false,
    enableNodeOptionsEnvironmentVariable: false,
    enableNodeCliInspectArguments: false,
    enableEmbeddedAsarIntegrityValidation: true,
    onlyLoadAppFromAsar: true,
  },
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
    ...(signtool && library && metadata
      ? { signtoolOptions: { sign: signWindows, signingHashAlgorithms: ['sha256'] } }
      : {}),
  },
  nsis: { artifactName: 'Miunit-Awake-${version}-windows-${arch}-Setup.${ext}' },
}
