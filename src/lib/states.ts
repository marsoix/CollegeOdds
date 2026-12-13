import stateNames from '../data/states.json';

export const STATE_NAMES: Record<string, string> = stateNames as Record<string, string>;

export const STATE_CODES: string[] = Object.keys(STATE_NAMES);

export function stateName(code: string): string {
  return STATE_NAMES[code] ?? code;
}

export function slugify(value: string): string {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\./g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

/** `/state/california-colleges/` */
export function statePathFromCode(code: string): string {
  return statePathFromName(stateName(code));
}

/** `/state/california-colleges/` from a full state name. */
export function statePathFromName(name: string): string {
  return `/state/${slugify(name)}-colleges/`;
}

export function chancesPath(slug: string): string {
  return `/chances/${slug}/`;
}

export const SAT_SCORES: number[] = Array.from(
  { length: 14 },
  (_, index) => 900 + index * 50,
);

export function satPath(score: number): string {
  return `/sat/${score}-sat-colleges/`;
}

export function satLabel(score: number): string {
  return `${score} SAT`;
}
