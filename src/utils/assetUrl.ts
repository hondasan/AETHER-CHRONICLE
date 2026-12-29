export function assetUrl(relativePath: string): string {
  const clean = relativePath.replace(/^\//, '');
  const base = import.meta.env.BASE_URL || './';
  if (base.endsWith('/')) {
    return `${base}${clean}`;
  }
  return `${base}/${clean}`;
}
