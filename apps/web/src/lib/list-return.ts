const KEY = 'kept.list.return';
type ListReturn = { target: string; parent: string };

export function rememberListReturn(target: string): void {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({
        target,
        parent: `${window.location.pathname}${window.location.search}${window.location.hash}`,
      } satisfies ListReturn),
    );
  } catch {}
}

export function readListReturn(): ListReturn | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<ListReturn>;
    return typeof value.target === 'string' && typeof value.parent === 'string'
      ? (value as ListReturn)
      : null;
  } catch {
    return null;
  }
}

export function forgetListReturn(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}
