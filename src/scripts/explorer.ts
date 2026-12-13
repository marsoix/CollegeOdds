import type { CollegeLite, OddsBand, StudentProfile } from '../lib/types';
import { computeOdds } from '../lib/odds-engine';
import { LIST_EVENT, PROFILE_EVENT, loadList, toggleCollege } from '../lib/storage';
import { formatCurrency, formatNumber, formatPercent, formatScoreRange, normalizeSearch, selectivityLabel } from '../lib/format';
import { STATE_NAMES } from '../lib/states';

/**
 * Homepage archive explorer: instant client-side filtering across all 1,660
 * colleges with live odds from the saved student profile.
 */

const PAGE = 30;
let colleges: CollegeLite[] = [];
let visible = PAGE;
const filters = { band: 'all' as 'all' | OddsBand, state: '', selectivity: '', query: '' };

const resultsEl = document.querySelector<HTMLElement>('[data-ex-results]');
const countEl = document.querySelector<HTMLElement>('[data-ex-count]');
const moreBtn = document.querySelector<HTMLElement>('[data-ex-more]');
const emptyEl = document.querySelector<HTMLElement>('[data-ex-empty]');
const loadingEl = document.querySelector<HTMLElement>('[data-ex-loading]');

function profileFromEvent(event: Event): StudentProfile {
  return (event as CustomEvent<StudentProfile>).detail;
 }

function rowTemplate(college: CollegeLite, odds: { band: OddsBand; percent: number }): HTMLLIElement {
  const li = document.createElement('li');
  li.className = 'card p-4 sm:p-5';
  li.setAttribute('data-ex-row', '');

  const link = document.createElement('a');
  link.className = 'row-link group';
  link.href = `/chances/${college.slug}/`;

  const top = document.createElement('div');
  top.className = 'flex flex-wrap items-start justify-between gap-2';

  const name = document.createElement('span');
  name.className = 'row-name font-display text-lg leading-snug text-ink group-hover:text-navy';
  name.textContent = college.name;

  const location = document.createElement('span');
  location.className = 'block text-sm text-ink-3';
  location.textContent = [college.city, college.stateName].filter(Boolean).join(', ');

  const nameWrap = document.createElement('span');
  nameWrap.append(name, location);
  top.append(nameWrap);

  const badge = document.createElement('span');
  badge.className = `badge badge-${odds.band} badge-dot tnum`;
  badge.textContent = `${odds.band === 'safety' ? 'Safety' : odds.band === 'target' ? 'Target' : 'Reach'} · ${odds.percent}%`;
  top.append(badge);

  const meta = document.createElement('div');
  meta.className = 'mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4';

  const acceptance = stat('Acceptance', formatPercent(college.acceptanceRate, 0));
  const sat = stat(
    college.sat25 !== null && college.sat75 !== null ? 'SAT range' : 'ACT range',
    college.sat25 !== null && college.sat75 !== null
      ? formatScoreRange(college.sat25, college.sat75, 'n/a')
      : formatScoreRange(college.act25, college.act75, 'n/a'),
  );
  const gpa = stat('Selectivity', selectivityLabel(college.acceptanceRate));
  const cost = stat('Cost', college.costOfAttendance !== null ? formatCurrency(college.costOfAttendance) : 'n/a');
  meta.append(acceptance, sat, gpa, cost);

  link.append(top, meta);
  li.append(link);

  const save = document.createElement('button');
  save.type = 'button';
  save.className = 'save-btn mt-3';
  save.setAttribute('data-save-btn', '');
  save.setAttribute('data-slug', college.slug);
  const saved = loadList().includes(college.slug);
  save.setAttribute('aria-pressed', saved ? 'true' : 'false');
  const icon = document.createElement('span');
  icon.setAttribute('data-save-icon', '');
  icon.textContent = saved ? '✓' : '+';
  const label = document.createElement('span');
  label.setAttribute('data-save-label', '');
  label.textContent = saved ? 'Saved to My List' : 'Save to My List';
  save.append(icon, label);
  li.append(save);

  return li;
}

function stat(label: string, value: string): HTMLElement {
  const wrap = document.createElement('div');
  const key = document.createElement('span');
  key.className = 'block text-[0.6875rem] uppercase tracking-wide text-ink-3';
  key.textContent = label;
  const val = document.createElement('span');
  val.className = 'block tnum font-medium text-ink';
  val.textContent = value;
  wrap.append(key, val);
  return wrap;
}

function applyFilters(profile: StudentProfile): CollegeLite[] {
  const q = normalizeSearch(filters.query);
  return colleges
    .filter((college) => {
      if (filters.state && college.state !== filters.state) return false;
      if (filters.selectivity === 'most' && !(college.acceptanceRate !== null && college.acceptanceRate < 20)) return false;
      if (filters.selectivity === 'selective' && !(college.acceptanceRate !== null && college.acceptanceRate >= 20 && college.acceptanceRate < 50)) return false;
      if (filters.selectivity === 'accessible' && !(college.acceptanceRate !== null && college.acceptanceRate >= 50)) return false;
      if (filters.band !== 'all') {
        const odds = computeOdds(profile, college);
        if (odds.band !== filters.band) return false;
      }
      if (q && !normalizeSearch(`${college.name} ${college.city ?? ''} ${college.stateName}`).includes(q)) return false;
      return true;
    })
    .sort((a, b) => (a.acceptanceRate ?? 101) - (b.acceptanceRate ?? 101) || a.name.localeCompare(b.name, 'en'));
}

let renderToken = 0;

function render(profile: StudentProfile): void {
  if (!resultsEl) return;
  const token = ++renderToken;
  const items = applyFilters(profile);
  const slice = items.slice(0, visible);

  resultsEl.replaceChildren(
    ...slice.map((college) => {
      const odds = computeOdds(profile, college);
      return rowTemplate(college, odds);
    }),
  );

  if (countEl) {
    countEl.textContent = `Showing ${formatNumber(slice.length)} of ${formatNumber(items.length)} colleges`;
  }
  if (moreBtn) {
    moreBtn.toggleAttribute('hidden', slice.length >= items.length);
  }
  if (emptyEl) {
    emptyEl.toggleAttribute('hidden', items.length > 0);
  }
  // Keep a reference for the async token check.
  void token;
}

function wireControls(): void {
  document.querySelectorAll<HTMLElement>('[data-ex-band]').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll<HTMLElement>('[data-ex-band]').forEach((other) => other.setAttribute('aria-pressed', 'false'));
      chip.setAttribute('aria-pressed', 'true');
      filters.band = (chip.getAttribute('data-ex-band') as 'all' | OddsBand) ?? 'all';
      visible = PAGE;
      render(loadProfileSafe());
    });
  });

  const stateSelect = document.querySelector<HTMLSelectElement>('[data-ex-state]');
  stateSelect?.addEventListener('change', () => {
    filters.state = stateSelect.value;
    visible = PAGE;
    render(loadProfileSafe());
  });

  const selectivitySelect = document.querySelector<HTMLSelectElement>('[data-ex-selectivity]');
  selectivitySelect?.addEventListener('change', () => {
    filters.selectivity = selectivitySelect.value;
    visible = PAGE;
    render(loadProfileSafe());
  });

  const search = document.querySelector<HTMLInputElement>('[data-ex-search]');
  search?.addEventListener('input', () => {
    filters.query = search.value;
    visible = PAGE;
    render(loadProfileSafe());
  });

  moreBtn?.addEventListener('click', () => {
    visible += PAGE;
    render(loadProfileSafe());
  });

  window.addEventListener(PROFILE_EVENT, (event) => render(profileFromEvent(event)));
  window.addEventListener(LIST_EVENT, () => {
    /* save buttons update themselves via delegation */
  });
}

function loadProfileSafe(): StudentProfile {
  try {
    const raw = window.localStorage.getItem('collegeodds:profile:v1');
    if (!raw) return { gpa: 3.5, testMode: 'sat', sat: 1220, act: 26, homeState: '' };
    return JSON.parse(raw) as StudentProfile;
  } catch {
    return { gpa: 3.5, testMode: 'sat', sat: 1220, act: 26, homeState: '' };
  }
}

function populateStateOptions(): void {
  const select = document.querySelector<HTMLSelectElement>('[data-ex-state]');
  if (!select) return;
  const present = new Set(colleges.map((college) => college.state));
  const options = Object.entries(STATE_NAMES)
    .filter(([code]) => present.has(code))
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  for (const { code, name } of options) {
    const option = document.createElement('option');
    option.value = code;
    option.textContent = name;
    select.append(option);
  }
}

async function init(): Promise<void> {
  if (!resultsEl) return;
  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const response = await fetch(`${base}data/colleges-compact.json`, {
      headers: { Accept: 'application/json' },
      cache: 'force-cache',
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    colleges = (await response.json()) as CollegeLite[];
    if (loadingEl) loadingEl.setAttribute('hidden', '');
    populateStateOptions();
    wireControls();
    render(loadProfileSafe());
  } catch {
    if (loadingEl) {
      loadingEl.textContent = 'The college archive could not be loaded. Refresh the page to try again.';
    }
  }
}

void init();

// Re-exported for potential reuse; tree-shaken otherwise.
export { toggleCollege };
