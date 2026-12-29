/** The few pages still black on white; the menu bar and the footer match them. */
const LIGHT_PAGES = ['/channels', '/status', '/prompt']

export const isLightPage = (pathname: string) =>
  LIGHT_PAGES.some(p => pathname === p || pathname.startsWith(`${p}/`))
