export function getMissingJwtSecrets(environment = process.env) {
  return ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']
    .filter((name) => !environment[name]?.trim());
}
