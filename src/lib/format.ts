import type { OddsBand } from './types';

const numberFormatter = new Intl.NumberFormat('en-US');
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return numberFormatter.format(value);
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return currencyFormatter.format(value);
}

export function formatPercent(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return `${value.toFixed(digits)}%`;
}

export function formatGpa(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return 'Not reported';
  return value.toFixed(2);
}

export function formatScoreRange(
  low: number | null | undefined,
  high: number | null | undefined,
  fallback = 'Not reported',
): string {
  if (low !== null && low !== undefined && high !== null && high !== undefined) {
    return `${formatNumber(low)}–${formatNumber(high)}`;
  }
  if (high !== null && high !== undefined) return `${formatNumber(high)} (75th)`;
  if (low !== null && low !== undefined) return `${formatNumber(low)} (25th)`;
  return fallback;
}

export function formatGpaRange(
  low: number | null | undefined,
  high: number | null | undefined,
  fallback = 'Not reported',
): string {
  if (low !== null && low !== undefined && high !== null && high !== undefined) {
    return `${low.toFixed(1)}–${high.toFixed(1)}`;
  }
  if (high !== null && high !== undefined) return high.toFixed(2);
  return fallback;
}

export function testPolicyLabel(value: string | null | undefined): string {
  if (!value) return 'Not reported';
  const normalized = value.trim().toLowerCase();
  if (normalized === 'neither required nor recommended') return 'Test-optional / test-blind';
  if (normalized === 'considered but not required') return 'Test-optional';
  if (normalized === 'required') return 'Tests required';
  if (normalized === 'recommended') return 'Tests recommended';
  if (normalized === 'unknown') return 'Policy not reported';
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function selectivityLabel(
  acceptanceRate: number | null | undefined,
): 'Most selective' | 'Selective' | 'Accessible' | 'Not reported' {
  if (acceptanceRate === null || acceptanceRate === undefined || !Number.isFinite(acceptanceRate)) {
    return 'Not reported';
  }
  if (acceptanceRate < 20) return 'Most selective';
  if (acceptanceRate < 50) return 'Selective';
  return 'Accessible';
}

export function bandLabel(band: OddsBand): 'Safety' | 'Target' | 'Reach' {
  return band.charAt(0).toUpperCase() + band.slice(1) as 'Safety' | 'Target' | 'Reach';
}

export function bandBadgeClass(band: OddsBand): string {
  return `badge badge-${band}`;
}

export function bandMeterClass(band: OddsBand): string {
  return `meter meter-${band}`;
}

export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count)} ${count === 1 ? singular : plural}`;
}
