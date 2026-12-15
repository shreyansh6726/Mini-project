import assert from 'node:assert/strict';
import test from 'node:test';
import resumeRoutes from '../routes/resumeRoutes.js';

test('resume router exposes candidate list, CRUD, and analysis endpoints', () => {
  const endpoints = resumeRoutes.stack
    .filter((layer) => layer.route)
    .map(({ route }) => ({
      path: route.path,
      methods: Object.keys(route.methods).sort(),
    }));

  assert.deepEqual(endpoints, [
    { path: '/', methods: ['get', 'post'] },
    { path: '/:id', methods: ['delete', 'get', 'patch'] },
    { path: '/:id/analyze', methods: ['post'] },
  ]);
});
