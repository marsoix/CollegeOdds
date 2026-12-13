import type { CollegeLite, OddsResult, StudentProfile } from '../lib/types';
import { computeOdds, bandDescription } from '../lib/odds-engine';
import { formatNumber } from '../lib/format';
import {
  DEFAULT_PROFILE,
  LIST_EVENT,
  PROFILE_EVENT,
  clearList,
  loadList,
  loadProfile,
  profileSummary,
  saveProfile,
  toggleCollege,
} from '../lib/storage';
import { STATE_NAMES } from '../lib/states';

/**
 * CollegeOdds global client runtime.
 * Pure vanilla TypeScript: profile persistence, live odds badges, score
 * comparison bars, and the "My College List" save buttons.
 */

type BlobMap = Map<string, CollegeLite>;

let blob: BlobMap | null = null;
let currentProfile: StudentProfile = { ...DEFAULT_PROFILE };

function collegeBlob(): BlobMap | null {
  if (blob) return blob;
  const node = document.querySelector<HTMLScriptElement>('script[data-colleges-blob]');
  if (!node?.textContent) return null;
  try {
    const parsed = JSON.parse(node.textContent) as CollegeLite[];
    blob = new Map(parsed.map((college) => [college.slug, college]));
    return blob;
  } catch {
    return null;
  }
}

export function collegeFromBlob(slug: string): CollegeLite | null {
  return collegeBlob()?.get(slug) ?? null;
}

export function oddsForSlug(slug: string, profile: StudentProfile = currentProfile): OddsResult | null {
  const college = collegeFromBlob(slug);
  if (!college) return null;
  return computeOdds(profile, college);
}

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

function renderBadge(el: HTMLElement, odds: OddsResult | null): void {
  if (!odds) return;
  el.className = `badge badge-${odds.band} badge-dot`;
  el.textContent = `${odds.band === 'safety' ? 'Safety' : odds.band === 'target' ? 'Target' : 'Reach'} · ${odds.percent}%`;
  el.setAttribute('data-band', odds.band);
}

function updateBadges(profile: StudentProfile): void {
  const badges = document.querySelectorAll<HTMLElement>('[data-odds-badge]');
  if (!badges.length) return;
  const map = collegeBlob();
  if (!map) return;
  badges.forEach((el) => {
    const slug = el.getAttribute('data-slug');
    if (!slug) return;
    const college = map.get(slug);
    if (!college) return;
    renderBadge(el, computeOdds(profile, college));
  });
}

/* ------------------------------------------------------------------ */
/* Chances page hero: big odds panel + reasons + meter                 */
/* ------------------------------------------------------------------ */

function updateOddsDetail(profile: StudentProfile): void {
  const root = document.querySelector<HTMLElement>('[data-odds-detail]');
  if (!root) return;
  const slug = root.getAttribute('data-slug');
  const college = slug ? collegeFromBlob(slug) : null;
  if (!college) return;
  const odds = computeOdds(profile, college);

  const bandEl = root.querySelector<HTMLElement>('[data-odds-band]');
  if (bandEl) {
    bandEl.className = `badge badge-${odds.band} badge-dot`;
    bandEl.textContent = `${odds.band === 'safety' ? 'Safety' : odds.band === 'target' ? 'Target' : 'Reach'} for your profile`;
  }

  const percentEl = root.querySelector<HTMLElement>('[data-odds-percent]');
  if (percentEl) percentEl.textContent = `${odds.percent}%`;

  const descEl = root.querySelector<HTMLElement>('[data-odds-desc]');
  if (descEl) descEl.textContent = bandDescription(odds.band);

  const meterEl = root.querySelector<HTMLElement>('[data-odds-meter]');
  if (meterEl) {
    meterEl.className = `meter meter-${odds.band}`;
    const fill = meterEl.querySelector<HTMLElement>('span');
    if (fill) fill.style.width = `${odds.percent}%`;
  }

  const listEl = root.querySelector<HTMLElement>('[data-odds-reasons]');
  if (listEl) {
    listEl.replaceChildren(
      ...odds.reasons.map((reason) => {
        const li = document.createElement('li');
        li.textContent = reason;
        return li;
      }),
    );
  }
}

/* ------------------------------------------------------------------ */
/* Score comparison bar                                                */
/* ------------------------------------------------------------------ */

function updateScoreCompare(profile: StudentProfile): void {
  const root = document.querySelector<HTMLElement>('[data-score-compare]');
  if (!root) return;
  const slug = root.getAttribute('data-slug');
  const college = slug ? collegeFromBlob(slug) : null;
  if (!college) return;

  const isAct = profile.testMode === 'act';
  const low = isAct ? college.act25 : college.sat25;
  const high = isAct ? college.act75 : college.sat75;
  const score = isAct ? profile.act : profile.sat;
  const min = isAct ? 1 : 400;
  const max = isAct ? 36 : 1600;

  root.replaceChildren();

  if (low === null || high === null) {
    const note = document.createElement('p');
    note.className = 'text-sm text-ink-3';
    note.textContent = isAct
      ? 'This college does not report an ACT range in the federal archive, so there is no test-score band to compare against.'
      : 'This college does not report an SAT range in the federal archive, so there is no test-score band to compare against.';
    root.append(note);
    return;
  }

  if (profile.testMode === 'optional' || score === null) {
    const note = document.createElement('p');
    note.className = 'text-sm text-ink-3';
    note.textContent = 'Add an SAT or ACT score to your profile to see exactly where you land inside this band.';
    root.append(note);
    const track = buildTrack(low, high, null, min, max, isAct);
    root.append(track);
    return;
  }

  root.append(buildTrack(low, high, score, min, max, isAct));
}

function buildTrack(low: number, high: number, score: number | null, min: number, max: number, isAct: boolean): HTMLElement {
  const scale = max - min || 1;
  const left = ((low - min) / scale) * 100;
  const width = Math.max(((high - low) / scale) * 100, 4);

  const track = document.createElement('div');
  track.className = 'compare-track';

  const range = document.createElement('div');
  range.className = 'compare-range';
  range.style.left = `${Math.max(left, 0)}%`;
  range.style.width = `${Math.min(width, 100 - Math.max(left, 0))}%`;
  range.setAttribute('role', 'img');
  range.setAttribute(
    'aria-label',
    `Reported middle 50%: ${formatNumber(low)}–${formatNumber(high)} ${isAct ? 'ACT' : 'SAT'}`,
  );
  track.append(range);

  if (score !== null) {
    const markerAt = Math.min(Math.max(((score - min) / scale) * 100, 0), 100);
    const marker = document.createElement('div');
    marker.className = 'compare-marker';
    marker.style.left = `${markerAt}%`;
    const label = document.createElement('span');
    label.className = 'compare-marker-label';
    label.style.left = `${Math.min(Math.max(markerAt, 8), 92)}%`;
    label.textContent = `You · ${formatNumber(score)}`;
    track.append(marker, label);
  }

  return track;
}

/* ------------------------------------------------------------------ */
/* Save buttons (event delegation covers JS-rendered cards too)        */
/* ------------------------------------------------------------------ */

function updateSaveButtons(): void {
  const list = new Set(loadList());
  document.querySelectorAll<HTMLElement>('[data-save-btn]').forEach((btn) => {
    const slug = btn.getAttribute('data-slug');
    if (!slug) return;
    const saved = list.has(slug);
    btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    const label = btn.querySelector('[data-save-label]');
    if (label) label.textContent = saved ? 'Saved to My List' : 'Save to My List';
    const icon = btn.querySelector('[data-save-icon]');
    if (icon) icon.textContent = saved ? '✓' : '+';
  });
  document.querySelectorAll<HTMLElement>('[data-list-count]').forEach((el) => {
    const count = list.size;
    el.textContent = count > 0 ? `${count}` : '';
    el.closest('a,button')?.toggleAttribute('data-has-items', count > 0);
  });
}

function handleSaveClick(event: Event): void {
  const btn = (event.target as HTMLElement | null)?.closest<HTMLElement>('[data-save-btn]');
  if (!btn) return;
  const slug = btn.getAttribute('data-slug');
  if (!slug) return;
  const { list, added } = toggleCollege(slug);
  updateSaveButtons();
  window.dispatchEvent(new CustomEvent(LIST_EVENT, { detail: { list, slug, added } }));
}

/* ------------------------------------------------------------------ */
/* Profile forms                                                       */
/* ------------------------------------------------------------------ */

function readForm(form: HTMLFormElement): StudentProfile {
  const get = (name: string) => form.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${name}"]`);
  const testMode = (get('testMode') as HTMLSelectElement)?.value;
  const satRaw = (get('sat') as HTMLInputElement)?.value.trim();
  const actRaw = (get('act') as HTMLInputElement)?.value.trim();

  const mode: StudentProfile['testMode'] = testMode === 'act' ? 'act' : testMode === 'optional' ? 'optional' : 'sat';
  const sat = satRaw === '' ? null : Math.min(1600, Math.max(400, Number(satRaw) || 1220));
  const act = actRaw === '' ? null : Math.min(36, Math.max(1, Number(actRaw) || 26));
  const gpaRaw = (get('gpa') as HTMLInputElement)?.value.trim();
  const gpa = Math.min(4, Math.max(2, Number(gpaRaw) || 3.5));
  const homeState = (get('homeState') as HTMLSelectElement)?.value ?? '';

  return { gpa, testMode: mode, sat, act, homeState };
}

function applyProfileToForms(exclude?: HTMLFormElement): void {
  document.querySelectorAll<HTMLFormElement>('[data-profile-form]').forEach((form) => {
    if (form === exclude) return;
    const set = (name: string, value: string) => {
      const field = form.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-field="${name}"]`);
      if (field && document.activeElement !== field) field.value = value;
    };
    set('gpa', currentProfile.gpa.toFixed(2));
    set('testMode', currentProfile.testMode);
    set('sat', currentProfile.sat === null ? '' : String(currentProfile.sat));
    set('act', currentProfile.act === null ? '' : String(currentProfile.act));
    set('homeState', currentProfile.homeState);
    const satField = form.querySelector<HTMLInputElement>('[data-field="sat"]');
    const actField = form.querySelector<HTMLInputElement>('[data-field="act"]');
    if (satField) satField.disabled = currentProfile.testMode !== 'sat';
    if (actField) actField.disabled = currentProfile.testMode !== 'act';
  });
}

function updateSummaries(): void {
  const summary = profileSummary(currentProfile);
  document.querySelectorAll<HTMLElement>('[data-profile-summary]').forEach((el) => {
    el.textContent = summary;
  });
}

export function refreshAllUI(): void {
  applyProfileToForms();
  updateSummaries();
  updateBadges(currentProfile);
  updateOddsDetail(currentProfile);
  updateScoreCompare(currentProfile);
  updateSaveButtons();
}

function handleProfileInput(event: Event): void {
  const form = (event.target as HTMLElement | null)?.closest<HTMLFormElement>('[data-profile-form]');
  if (!form) return;
  currentProfile = readForm(form);
  saveProfile(currentProfile);
  applyProfileToForms(form);
  updateSummaries();
  updateBadges(currentProfile);
  updateOddsDetail(currentProfile);
  updateScoreCompare(currentProfile);
  window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: currentProfile }));
}

function wireProfileToggles(): void {
  document.querySelectorAll<HTMLElement>('[data-profile-toggle]').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const panelId = toggle.getAttribute('aria-controls');
      if (!panelId) return;
      const panel = document.getElementById(panelId);
      if (!panel) return;
      const open = !panel.hasAttribute('hidden');
      if (open) {
        panel.setAttribute('hidden', '');
      } else {
        panel.removeAttribute('hidden');
      }
      toggle.setAttribute('aria-expanded', open ? 'false' : 'true');
    });
  });
}

/* ------------------------------------------------------------------ */
/* Home-state select options                                           */
/* ------------------------------------------------------------------ */

function populateStateSelects(): void {
  const options = Object.entries(STATE_NAMES)
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  document.querySelectorAll<HTMLSelectElement>('[data-field="homeState"]').forEach((select) => {
    if (select.options.length > 1) return;
    for (const { code, name } of options) {
      const option = document.createElement('option');
      option.value = code;
      option.textContent = name;
      select.append(option);
    }
    select.value = currentProfile.homeState;
  });
}

/* ------------------------------------------------------------------ */
/* Boot                                                                */
/* ------------------------------------------------------------------ */

function boot(): void {
  currentProfile = loadProfile();
  populateStateSelects();
  wireProfileToggles();

  const heroForm = document.querySelector<HTMLFormElement>('[data-profile-form][data-open="true"]');
  if (heroForm) heroForm.removeAttribute('hidden');

  document.addEventListener('input', handleProfileInput);
  document.addEventListener('change', handleProfileInput);
  document.addEventListener('click', handleSaveClick);

  const clearBtn = document.querySelector<HTMLElement>('[data-mylist-clear]');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      clearList();
      updateSaveButtons();
      window.dispatchEvent(new CustomEvent(LIST_EVENT, { detail: { list: [], slug: null, added: false } }));
    });
  }

  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key.includes('collegeodds')) {
      currentProfile = loadProfile();
      updateSaveButtons();
      refreshAllUI();
      window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: currentProfile }));
      window.dispatchEvent(new CustomEvent(LIST_EVENT, { detail: { list: loadList(), slug: null, added: false } }));
    }
  });

  applyProfileToForms();
  refreshAllUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
