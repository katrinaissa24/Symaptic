/** Opens a screen under /files without asking the server. Next.js keeps usePathname in step with these. */
export function go(path: string) {
  window.history.pushState(null, '', path);
  window.scrollTo(0, 0);
}
export const swap = (path: string) => window.history.replaceState(null, '', path);
