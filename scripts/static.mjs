import nodePath from 'node:path';

/**
 * Wandelt eine URL in einen Dateipfad unterhalb von `root` um.
 * Gibt null zurück, wenn der Pfad außerhalb von `root` landen würde oder ungültig ist.
 * `pathMod` ist austauschbar (path.win32 für Tests auf Windows-Pfade).
 */
export function resolveStatic(root, urlPath, pathMod = nodePath) {
  let p = String(urlPath ?? '/').split('?')[0].split('#')[0];
  try {
    p = decodeURIComponent(p);
  } catch {
    return null;
  }
  if (p.includes('\0')) return null;
  if (p.endsWith('/') || p === '') p += 'index.html';
  const base = pathMod.resolve(root);
  const full = pathMod.resolve(base, p.replace(/^[/\\]+/, ''));
  if (full !== base && !full.startsWith(base.endsWith(pathMod.sep) ? base : base + pathMod.sep)) return null;
  return full;
}
