// Keeps install safe when optional postinstall steps are not needed.
// Currently a no-op placeholder that also verifies the Node version.
const major = Number(process.versions.node.split('.')[0]);
if (major < 18) {
  console.error('Node 18 or newer is required.');
  process.exit(1);
}
