import { useEffect, useState } from 'preact/hooks';

export type Route = { path: string; params: string[] };

function parse(): Route {
  const hash = location.hash.replace(/^#\/?/, '').split('?')[0];
  const parts = hash.split('/').filter(Boolean);
  return { path: parts[0] ?? 'heute', params: parts.slice(1) };
}

export function useRoute(): Route {
  const [r, setR] = useState(parse());
  useEffect(() => {
    const on = () => setR(parse());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return r;
}

export function go(path: string): void {
  location.hash = `#/${path}`;
}
