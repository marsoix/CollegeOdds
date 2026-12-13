/**
 * Client-side state filter shared by the SAT bracket pages: filters bracket
 * rows across the Safety / Target / Reach groups and updates per-group counts.
 */

const stateSelect = document.querySelector<HTMLSelectElement>('[data-bracket-state]');

function applyFilter(): void {
  if (!stateSelect) return;
  const value = stateSelect.value;
  const groups = document.querySelectorAll<HTMLElement>('[data-group]');

  groups.forEach((group) => {
    const rows = group.querySelectorAll<HTMLElement>('[data-row-state]');
    let shown = 0;
    rows.forEach((row) => {
      const match = !value || row.getAttribute('data-row-state') === value;
      row.toggleAttribute('hidden', !match);
      if (match) shown += 1;
    });
    const countEl = group.querySelector<HTMLElement>('[data-group-count]');
    if (countEl) {
      countEl.textContent = value
        ? `${shown} of ${rows.length}`
        : `${rows.length} ${rows.length === 1 ? 'college' : 'colleges'}`;
    }
    group.toggleAttribute('hidden', shown === 0 && Boolean(value));
  });
}

stateSelect?.addEventListener('change', applyFilter);

if (stateSelect && stateSelect.value) {
  applyFilter();
}
