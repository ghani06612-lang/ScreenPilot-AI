'use strict';

/** Smoke test — verifies core modules load */
const paths = [
  '../src/shared/appearance',
  '../src/services/chatStore',
  '../src/services/authStore',
  '../src/main/oauthService',
];

let failed = 0;
for (const p of paths) {
  try {
    require(p);
    console.log('OK', p);
  } catch (e) {
    console.error('FAIL', p, e.message);
    failed++;
  }
}

process.exit(failed ? 1 : 0);
