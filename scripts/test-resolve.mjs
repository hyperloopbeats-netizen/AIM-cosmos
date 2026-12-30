// Resolves extensionless relative imports (./goals -> ./goals.ts) for node --test.
export async function resolve(specifier, context, next) {
  try { return await next(specifier, context); }
  catch (e) {
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\.[cm]?[jt]sx?$/.test(specifier)) {
      for (const ext of ['.ts', '.tsx', '/index.ts']) {
        try { return await next(specifier + ext, context); } catch {}
      }
    }
    throw e;
  }
}
