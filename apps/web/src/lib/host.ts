export type HostKind = 'root' | 'app' | 'admin' | 'unknown';

export type HostLabel = Exclude<HostKind, 'unknown'>;

const ROOT_HOSTS = new Set([
  'localhost',
  'lvh.me',
  'bonuscard.cz',
  'www.bonuscard.cz',
]);

const APP_HOSTS = new Set([
  'app.lvh.me',
  'app.bonuscard.cz',
]);

const ADMIN_HOSTS = new Set([
  'admin.lvh.me',
  'admin.bonuscard.cz',
]);

const HOSTS_BY_LABEL: Record<HostLabel, ReadonlySet<string>> = {
  root: ROOT_HOSTS,
  app: APP_HOSTS,
  admin: ADMIN_HOSTS,
};

function stripPort(host: string): string {
  const colon = host.indexOf(':');
  return colon === -1 ? host : host.slice(0, colon);
}

function portOf(host: string): string {
  const colon = host.indexOf(':');
  return colon === -1 ? '' : host.slice(colon);
}

export function classifyHost(rawHost: string | null | undefined): HostKind {
  if (!rawHost) return 'unknown';
  const host = stripPort(rawHost).toLowerCase();
  if (ROOT_HOSTS.has(host)) return 'root';
  if (APP_HOSTS.has(host)) return 'app';
  if (ADMIN_HOSTS.has(host)) return 'admin';
  return 'unknown';
}

// Given any known host, find the equivalent host for the requested label.
// Used to redirect across subdomains while preserving the dev/prod environment.
export function subdomainHostFor(rawHost: string, label: HostLabel): string {
  const host = stripPort(rawHost).toLowerCase();
  const port = portOf(rawHost);

  // Plain `localhost` cannot host subdomains in a way that supports cookie
  // sharing, so devs must use the lvh.me family for cross-subdomain
  // features. Map localhost to lvh.me when leaving root.
  const family = familyFor(host);
  const target = pickHostForLabel(family, label);
  return `${target}${port}`;
}

type HostFamily = 'localhost' | 'lvh' | 'prod';

function familyFor(host: string): HostFamily {
  if (host.endsWith('bonuscard.cz')) return 'prod';
  if (host === 'lvh.me' || host.endsWith('.lvh.me')) return 'lvh';
  return 'localhost';
}

function pickHostForLabel(family: HostFamily, label: HostLabel): string {
  if (family === 'prod') {
    if (label === 'root') return 'bonuscard.cz';
    if (label === 'app') return 'app.bonuscard.cz';
    return 'admin.bonuscard.cz';
  }
  if (family === 'lvh') {
    if (label === 'root') return 'lvh.me';
    if (label === 'app') return 'app.lvh.me';
    return 'admin.lvh.me';
  }
  // localhost family: there is no localhost subdomain that supports cookie
  // sharing, so any non-root request from localhost gets bumped to the
  // lvh.me family for app/admin.
  if (label === 'root') return 'localhost';
  if (label === 'app') return 'app.lvh.me';
  return 'admin.lvh.me';
}

// Cookie domain for cross-subdomain auth.
// Returns undefined for plain `localhost` because browsers refuse the
// `Domain` attribute on `localhost` — cookies stay host-only there.
export function cookieDomainFor(rawHost: string | null | undefined): string | undefined {
  if (!rawHost) return undefined;
  const host = stripPort(rawHost).toLowerCase();
  if (host.endsWith('bonuscard.cz')) return '.bonuscard.cz';
  if (host === 'lvh.me' || host.endsWith('.lvh.me')) return '.lvh.me';
  return undefined;
}
