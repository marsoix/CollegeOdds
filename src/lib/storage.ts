import type { StudentProfile } from './types';

/**
 * Client-side persistence for the student profile and "My College List".
 * Everything lives in localStorage — no accounts, no backend, no tracking.
 */

const PROFILE_KEY = 'collegeodds:profile:v1';
const LIST_KEY = 'collegeodds:mylist:v1';
const MAX_LIST = 60;

export const DEFAULT_PROFILE: StudentProfile = {
  gpa: 3.5,
  testMode: 'sat',
  sat: 1220,
  act: 26,
  homeState: '',
};

export const PROFILE_EVENT = 'collegeodds:profile';
export const LIST_EVENT = 'collegeodds:list';

function clampNumber(value: unknown, low: number, high: number, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(high, Math.max(low, parsed));
}

function isTestMode(value: unknown): value is StudentProfile['testMode'] {
  return value === 'sat' || value === 'act' || value === 'optional';
}

export function loadProfile(): StudentProfile {
  if (typeof window === 'undefined') return { ...DEFAULT_PROFILE };
  try {
    const raw = window.localStorage.getItem(PROFILE_KEY);
    if (!raw) return { ...DEFAULT_PROFILE };
    const parsed = JSON.parse(raw) as Partial<StudentProfile>;
    return {
      gpa: clampNumber(parsed.gpa, 2, 4, DEFAULT_PROFILE.gpa),
      testMode: isTestMode(parsed.testMode) ? parsed.testMode : DEFAULT_PROFILE.testMode,
      sat: parsed.sat === null ? null : clampNumber(parsed.sat, 400, 1600, DEFAULT_PROFILE.sat ?? 1220),
      act: parsed.act === null ? null : clampNumber(parsed.act, 1, 36, DEFAULT_PROFILE.act ?? 26),
      homeState: typeof parsed.homeState === 'string' ? parsed.homeState.toUpperCase().slice(0, 2) : '',
    };
  } catch {
    return { ...DEFAULT_PROFILE };
  }
}

export function saveProfile(profile: StudentProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    /* private mode — stay in-memory */
  }
}

export function loadList(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((slug): slug is string => typeof slug === 'string').slice(0, MAX_LIST);
  } catch {
    return [];
  }
}

export function saveList(slugs: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LIST_KEY, JSON.stringify(slugs.slice(0, MAX_LIST)));
  } catch {
    /* private mode */
  }
}

export function toggleCollege(slug: string): { list: string[]; added: boolean } {
  const list = loadList();
  const index = list.indexOf(slug);
  const added = index === -1;
  if (added) {
    list.push(slug);
  } else {
    list.splice(index, 1);
  }
  saveList(list);
  return { list, added };
}

export function removeCollege(slug: string): string[] {
  const list = loadList().filter((item) => item !== slug);
  saveList(list);
  return list;
}

export function clearList(): string[] {
  saveList([]);
  return [];
}

/** Profile summary for compact UI strips. */
export function profileSummary(profile: StudentProfile): string {
  const test =
    profile.testMode === 'sat' && profile.sat !== null
      ? `${profile.sat} SAT`
      : profile.testMode === 'act' && profile.act !== null
        ? `${profile.act} ACT`
        : 'Test-optional';
  const home = profile.homeState ? `Home: ${profile.homeState}` : 'No home state';
  return `${profile.gpa.toFixed(2)} GPA · ${test} · ${home}`;
}
