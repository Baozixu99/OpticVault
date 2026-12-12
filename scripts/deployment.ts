import { loadEnv } from 'vite'

// Resolve the public registry, social cards and Vite base from the same
// environment in both the Node registry generator and the site build.
export function deployment(mode = 'production', directory = '.') {
  const env = loadEnv(mode, directory, ['PUBLIC_ORIGIN', 'OPTIC_ORIGIN', 'VITE_BASE_PATH'])
  const path = env.VITE_BASE_PATH?.trim()
  const base = !path || path === './' ? './' : '/' + path.replace(/^\/+|\/+$/g, '') + '/'
  const normalized = base === '//' ? '/' : base
  if (
    normalized !== './' &&
    (/[?#\\]/.test(normalized) || new URL(normalized, 'https://example.org').pathname !== normalized)
  )
    throw new Error('VITE_BASE_PATH must be a URL path, e.g. /OpticVault/')

  const published = env.PUBLIC_ORIGIN?.trim() || env.OPTIC_ORIGIN?.trim()
  const url = new URL(published || 'https://baozixu99.github.io')
  if (!/^https?:$/.test(url.protocol) || url.search || url.hash || url.username || url.password)
    throw new Error('PUBLIC_ORIGIN must be a public HTTP(S) URL without a query or fragment')
  if (url.pathname === '/') {
    if (normalized !== './') url.pathname = normalized
    else if (!published) url.pathname = '/OpticVault/'
  }
  return { base: normalized, origin: url.href.replace(/\/+$/, '') }
}
