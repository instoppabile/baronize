export type Locale = 'it' | 'en';

export function isLocale(value: unknown): value is Locale {
  return value === 'it' || value === 'en';
}

export function browserLocale(header: string | null): Locale {
  const preferred = (header ?? '').split(',').map(entry => {
    const [range, weight] = entry.trim().toLowerCase().split(';');
    return { range, priority: weight === undefined ? 1 : Number(weight.trim().replace(/^q\s*=\s*/, '')) };
  }).filter(({ range, priority }) => range && priority > 0 && priority <= 1)
    .sort((a, b) => b.priority - a.priority)[0];
  return preferred && /^it(?:-|$)/.test(preferred.range) ? 'it' : 'en';
}
