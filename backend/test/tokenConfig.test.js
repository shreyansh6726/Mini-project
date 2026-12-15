import assert from 'node:assert/strict';
import test from 'node:test';
import { register } from '../controller/authController.js';
import { getMissingJwtSecrets } from '../utils/authConfig.js';

test('JWT configuration reports missing signing secrets without exposing values', () => {
  assert.deepEqual(getMissingJwtSecrets({}), ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']);
  assert.deepEqual(
    getMissingJwtSecrets({ JWT_ACCESS_SECRET: 'configured', JWT_REFRESH_SECRET: 'configured' }),
    [],
  );
  assert.deepEqual(
    getMissingJwtSecrets({ JWT_ACCESS_SECRET: 'configured', JWT_REFRESH_SECRET: '   ' }),
    ['JWT_REFRESH_SECRET'],
  );
});

test('registration rejects missing JWT secrets before database writes', async () => {
  const previousAccessSecret = process.env.JWT_ACCESS_SECRET;
  const previousRefreshSecret = process.env.JWT_REFRESH_SECRET;
  delete process.env.JWT_ACCESS_SECRET;
  delete process.env.JWT_REFRESH_SECRET;

  let statusCode;
  let responseBody;
  const response = {
    status(code) {
      statusCode = code;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };

  try {
    await register({ body: { fullName: 'Test Candidate', email: 'candidate@example.test', password: 'password123', role: 'candidate' } }, response);
    assert.equal(statusCode, 503);
    assert.equal(responseBody.success, false);
    assert.match(responseBody.message, /JWT_ACCESS_SECRET and JWT_REFRESH_SECRET/);
  } finally {
    if (previousAccessSecret === undefined) delete process.env.JWT_ACCESS_SECRET;
    else process.env.JWT_ACCESS_SECRET = previousAccessSecret;
    if (previousRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = previousRefreshSecret;
  }
});
