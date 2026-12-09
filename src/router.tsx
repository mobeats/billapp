export type RouteName =
  | 'landing'
  | 'login'
  | 'register'
  | 'impressum'
  | 'datenschutz'
  | 'dashboard'
  | 'not-found'

export type Route = { name: RouteName }

export const ROUTES: Record<string, RouteName> = {
  '/': 'landing',
  '/login': 'login',
  '/registrieren': 'register',
  '/impressum': 'impressum',
  '/datenschutz': 'datenschutz',
  '/dashboard': 'dashboard',
}

export function normalizePath(pathname: string): string {
  if (!pathname) return '/'
  const trimmed = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
  return trimmed || '/'
}

export function getRoute(pathname: string): Route {
  const path = normalizePath(pathname)
  const known = ROUTES[path]
  if (known) return { name: known }
  return { name: 'not-found' }
}

export function navigate(path: string, replace = false) {
  if (replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}