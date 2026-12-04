// Render's assigned origin is available in the runtime environment.
const origin = new URL(process.env.RENDER_EXTERNAL_URL);
if (origin.protocol !== 'https:' || !process.env.RENDER_GIT_COMMIT) {
  throw new Error('Render HTTPS 주소와 Git 커밋을 확인하세요.');
}
process.env.CORIUM_PLAYER_ONLY = '1';
process.env.CORIUM_HTTPS_ORIGIN = origin.origin;
process.env.CORIUM_BIND = '0.0.0.0';
process.env.CORIUM_LAB_DIR = '/tmp/corium-player';
await import('../../tools/lab/server.mjs');
