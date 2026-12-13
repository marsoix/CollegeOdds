import type { CollegeLite, OddsBand, StudentProfile } from '../lib/types';
import { computeOdds } from '../lib/odds-engine';
import { LIST_EVENT, PROFILE_EVENT, clearList, loadList, removeCollege } from '../lib/storage';
import { formatCurrency, formatPercent, formatScoreRange, selectivityLabel } from '../lib/format';

/**
 * /my-list/ — saved college list with Safety / Target / Reach grouping and the
 * automatic List Balance Diagnostic (target balance: 2 Safety / 4 Target / 2 Reach).
 */

const root = document.querySelector<HTMLElement>('[data-mylist-root]');

interface Diagnostic {
  level: 'ok' | 'warn';
  text: string;
}

let colleges: CollegeLite[] = [];

function profileFromEvent(event: Event): StudentProfile {
  return (event as CustomEvent<StudentProfile>).detail;
}

function currentProfile(): StudentProfile {
  try {
    const raw = window.localStorage.getItem('collegeodds:profile:v1');
    if (!raw) return { gpa: 3.5, testMode: 'sat', sat: 1220, act: 26, homeState: '' };
    return JSON.parse(raw) as StudentProfile;
  } catch {
    return { gpa: 3.5, testMode: 'sat', sat: 1220, act: 26, homeState: '' };
  }
}

function itemCard(college: CollegeLite, profile: StudentProfile): HTMLLIElement {
  const odds = computeOdds(profile, college);
  const li = document.createElement('li');
  li.className = 'card p-4 sm:p-5';

  const head = document.createElement('div');
  head.className = 'flex flex-wrap items-start justify-between gap-2';

  const nameWrap = document.createElement('div');
  const link = document.createElement('a');
  link.className = 'font-display text-lg leading-snug text-ink hover:text-navy';
  link.href = `/chances/${college.slug}/`;
  link.textContent = college.name;
  const loc = document.createElement('span');
  loc.className = 'block text-sm text-ink-3';
  loc.textContent = [college.city, college.stateName].filter(Boolean).join(', ');
  nameWrap.append(link, loc);
  head.append(nameWrap);

  const badge = document.createElement('span');
  badge.className = `badge badge-${odds.band} badge-dot tnum`;
  badge.textContent = `${odds.band === 'safety' ? 'Safety' : odds.band === 'target' ? 'Target' : 'Reach'} · ${odds.percent}%`;
  head.append(badge);

  const meta = document.createElement('div');
  meta.className = 'mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4';
  meta.append(
    stat('Acceptance', formatPercent(college.acceptanceRate, 0)),
    stat('SAT range', formatScoreRange(college.sat25, college.sat75, 'n/a')),
    stat('Selectivity', selectivityLabel(college.acceptanceRate)),
    stat('Cost', college.costOfAttendance !== null ? formatCurrency(college.costOfAttendance) : 'n/a'),
  );

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'save-btn mt-3';
  remove.setAttribute('aria-pressed', 'true');
  remove.textContent = 'Remove from My List';
  remove.addEventListener('click', () => {
    removeCollege(college.slug);
    render();
    window.dispatchEvent(new CustomEvent(LIST_EVENT, { detail: { list: loadList(), slug: college.slug, added: false } }));
  });

  li.append(head, meta, remove);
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

function diagnosticMessages(counts: Record<OddsBand, number>, total: number): Diagnostic[] {
  const messages: Diagnostic[] = [];
  if (total === 0) return messages;

  const reachShare = counts.reach / total;
  if (reachShare > 0.5) {
    messages.push({
      level: 'warn',
      text: `More than half of your list (${formatPercent(reachShare * 100, 0)} of schools) is Reach colleges. Applications there are unpredictable — balance the list before you finalize it.`,
    });
  }
  if (counts.safety < 2) {
    messages.push({
      level: 'warn',
      text: 'You have fewer than 2 Safety schools. Most counselors recommend at least two colleges where your odds are high and cost is manageable.',
    });
  }
  if (counts.target < 4 && total >= 6) {
    messages.push({
      level: 'warn',
      text: 'Target schools are where most admissions are won. Aim for around four realistic matches on your list.',
    });
  }
  if (!messages.length) {
    messages.push({
      level: 'ok',
      text: 'Your list is well balanced. Keep the target balance in mind as you add schools: 2 Safety, 4 Target, and 2 Reach is a classic counselor-approved shape.',
    });
  }
  return messages;
}

function groupSection(band: OddsBand, items: CollegeLite[], profile: StudentProfile): HTMLElement | null {
  if (!items.length) return null;
  const section = document.createElement('section');
  section.className = 'mt-8 first:mt-0';

  const head = document.createElement('div');
  head.className = 'flex items-center gap-3';
  const badge = document.createElement('span');
  badge.className = `badge badge-${band} badge-dot`;
  badge.textContent = `${band === 'safety' ? 'Safety' : band === 'target' ? 'Target' : 'Reach'} · ${items.length} ${items.length === 1 ? 'school' : 'schools'}`;
  const desc = document.createElement('span');
  desc.className = 'text-sm text-ink-3';
  desc.textContent =
    band === 'safety'
      ? 'High odds with your current profile.'
      : band === 'target'
        ? 'Realistic matches with your current profile.'
        : 'Competitive — outcomes are uncertain.';
  head.append(badge, desc);
  section.append(head);

  const list = document.createElement('ul');
  list.className = 'mt-4 grid gap-4 lg:grid-cols-2';
  items.forEach((college) => list.append(itemCard(college, profile)));
  section.append(list);
  return section;
}

function render(): void {
  if (!root) return;
  const profile = currentProfile();
  const slugs = loadList();
  root.replaceChildren();

  if (!slugs.length) {
    const empty = document.createElement('div');
    empty.className = 'card p-8 text-center';

    const title = document.createElement('h2');
    title.className = 'font-display display-2 text-ink';
    title.textContent = 'Your list is empty';

    const copy = document.createElement('p');
    copy.className = 'mx-auto mt-3 max-w-md text-ink-2';
    copy.textContent =
      'Browse the calculator or any college chances page and press “Save to My List”. Your list is stored on this device — no account needed.';

    const cta = document.createElement('a');
    cta.className = 'btn-primary mt-6 inline-flex';
    cta.href = '/';
    cta.textContent = 'Find colleges';

    empty.append(title, copy, cta);
    root.append(empty);
    return;
  }

  const map = new Map(colleges.map((college) => [college.slug, college]));
  const items = slugs
    .map((slug) => map.get(slug))
    .filter((college): college is CollegeLite => Boolean(college));

  const groups: Record<OddsBand, CollegeLite[]> = { safety: [], target: [], reach: [] };
  const counts: Record<OddsBand, number> = { safety: 0, target: 0, reach: 0 };
  for (const college of items) {
    const odds = computeOdds(profile, college);
    groups[odds.band].push(college);
    counts[odds.band] += 1;
  }

  /* Balance diagnostic panel */
  const panel = document.createElement('div');
  panel.className = 'card p-5 sm:p-6';

  const panelTitle = document.createElement('h2');
  panelTitle.className = 'font-display text-xl text-ink';
  panelTitle.textContent = 'List Balance Diagnostic';

  const targetRow = document.createElement('div');
  targetRow.className = 'mt-4 grid grid-cols-3 gap-3 text-center';
  const targets: Array<[OddsBand, number, string]> = [
    ['safety', 2, 'Safety'],
    ['target', 4, 'Target'],
    ['reach', 2, 'Reach'],
  ];
  for (const [band, target, label] of targets) {
    const cell = document.createElement('div');
    cell.className = 'rounded-lg border border-line bg-paper p-3';
    const num = document.createElement('span');
    num.className = `block tnum text-2xl font-semibold ${counts[band] >= target ? 'text-safety' : 'text-ink-3'}`;
    num.textContent = `${counts[band]}/${target}`;
    const key = document.createElement('span');
    key.className = `badge badge-${band} mt-1`;
    key.textContent = `${label} schools`;
    cell.append(num, key);
    targetRow.append(cell);
  }

  const messageList = document.createElement('ul');
  messageList.className = 'mt-4 space-y-2';
  for (const message of diagnosticMessages(counts, items.length)) {
    const li = document.createElement('li');
    li.className = message.level === 'warn' ? 'rounded-lg bg-reach-soft p-3 text-sm text-reach' : 'rounded-lg bg-safety-soft p-3 text-sm text-safety';
    li.textContent = message.text;
    messageList.append(li);
  }

  const total = document.createElement('p');
  total.className = 'mt-3 text-sm text-ink-3';
  total.textContent = `${items.length} ${items.length === 1 ? 'school' : 'schools'} saved on this device · odds recalculate instantly when you edit your profile.`;

  panel.append(panelTitle, targetRow, messageList, total);
  root.append(panel);

  const order: OddsBand[] = ['safety', 'target', 'reach'];
  for (const band of order) {
    const section = groupSection(band, groups[band], profile);
    if (section) root.append(section);
  }
}

async function init(): Promise<void> {
  if (!root) return;
  try {
    const base = import.meta.env.BASE_URL ?? '/';
    const response = await fetch(`${base}data/colleges-compact.json`, {
      headers: { Accept: 'application/json' },
      cache: 'force-cache',
    });
    colleges = (await response.json()) as CollegeLite[];
  } catch {
    colleges = [];
  }
  render();
  window.addEventListener(PROFILE_EVENT, (event) => {
    void profileFromEvent(event);
    render();
  });
  window.addEventListener(LIST_EVENT, render);

  const clearBtn = document.querySelector<HTMLElement>('[data-mylist-clear]');
  clearBtn?.addEventListener('click', () => {
    clearList();
    render();
  });
}

void init();
