import assert from 'node:assert/strict';
import test from 'node:test';
import candidateRoutes from '../routes/candidateRoutes.js';

test('candidate router exposes profile read, update, and field removal endpoints', () => {
  const endpoints = candidateRoutes.stack
    .filter((layer) => layer.route)
    .map(({ route }) => ({
      path: route.path,
      methods: Object.keys(route.methods).sort(),
    }));

  assert.deepEqual(endpoints, [
    { path: '/profile', methods: ['get', 'patch'] },
    { path: '/profile/fields/:field', methods: ['delete'] },
  ]);
});
