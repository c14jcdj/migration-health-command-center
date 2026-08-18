// DEMO-ONLY authentication. These credentials ship in the client bundle and the
// gate is trivially bypassable — this is a presentation gate for an internal demo,
// NOT real security. A production version would authenticate against an identity
// provider (SSO/OAuth) server-side.
export const DEMO_EMAIL = 'demo@beaconpartners.com'
export const DEMO_PASSWORD = 'migration2026'

export function checkCredentials(email: string, password: string): boolean {
  return email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD
}
