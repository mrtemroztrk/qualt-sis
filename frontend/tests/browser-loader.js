// Only replace browser UI translation helpers and Vite's compile-time constant.
// The API client, session and cache under test are the production modules.
export async function load(url, context, nextLoad) {
  if (url.endsWith('/src/i18n/language.js')) {
    return { format: 'module', shortCircuit: true, source: 'export const t = value => value;' };
  }
  if (url.endsWith('/src/utils/format.js')) {
    return { format: 'module', shortCircuit: true, source: 'export const human = value => value;' };
  }
  const result = await nextLoad(url, context);
  if (url.endsWith('/src/api/client.js')) {
    return { ...result, source: result.source.toString().replace('import.meta.env.VITE_API_ORIGIN', "''") };
  }
  return result;
}
