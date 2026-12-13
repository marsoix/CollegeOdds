import type { CollegeLite, CollegeRecord, OddsBand, OddsResult, StudentProfile } from './types';
import { formatGpa, formatNumber, formatPercent } from './format';
import { stateName } from './states';

/**
 * CollegeOdds admission odds engine.
 *
 * A transparent, deterministic model that runs entirely in the browser:
 *
 *   estimated odds = institutional acceptance rate
 *                    × academic-position factor (test score)
 *                    × academic-position factor (GPA)
 *                    × in-state context factor (public universities)
 *
 * The academic-position factors compare the student's GPA and SAT/ACT with the
 * college's reported 25th–75th percentile band and its modeled GPA profile.
 * They move the estimate up when the student sits above the band and down when
 * the student sits below it. Nothing is hidden: every page explains which
 * factors applied.
 */

const SAFETY_THRESHOLD = 70;
const TARGET_THRESHOLD = 30;
const MIN_PERCENT = 2;
const MAX_PERCENT = 98;

type Collegeish = Pick<
  CollegeRecord,
  'name' | 'state' | 'stateName' | 'type' | 'acceptanceRate' | 'sat25' | 'sat75' | 'act25' | 'act75' | 'gpaLow' | 'gpaHigh'
>;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

function testPosition(score: number, low: number, high: number): number {
  const span = high - low || 1;
  return clamp((score - low) / span, -0.5, 1.5);
}

export function classifyPercent(percent: number): OddsBand {
  if (percent >= SAFETY_THRESHOLD) return 'safety';
  if (percent >= TARGET_THRESHOLD) return 'target';
  return 'reach';
}

export interface OddsBreakdown {
  percent: number;
  testFactor: number | null;
  gpaFactor: number | null;
  stateFactor: number | null;
  testPosition: number | null;
  gpaPosition: number | null;
}

export function computeBreakdown(profile: StudentProfile, college: Collegeish): OddsBreakdown {
  const base = college.acceptanceRate ?? 60;
  let testFactor: number | null = null;
  let gpaFactor: number | null = null;
  let stateFactor: number | null = null;
  let scorePosition: number | null = null;
  let gpaPosition: number | null = null;

  if (profile.testMode === 'sat' && profile.sat !== null && college.sat25 !== null && college.sat75 !== null) {
    scorePosition = testPosition(profile.sat, college.sat25, college.sat75);
    testFactor = 1 + 0.55 * scorePosition;
  } else if (profile.testMode === 'act' && profile.act !== null && college.act25 !== null && college.act75 !== null) {
    scorePosition = testPosition(profile.act, college.act25, college.act75);
    testFactor = 1 + 0.55 * scorePosition;
  }

  if (college.gpaLow !== null && college.gpaHigh !== null) {
    gpaPosition = testPosition(profile.gpa, college.gpaLow, college.gpaHigh);
    gpaFactor = 1 + 0.35 * gpaPosition;
  }

  if (profile.homeState && profile.homeState === college.state && college.type === 'public') {
    stateFactor = 1.08;
  }

  const percent = clamp(
    base * (testFactor ?? 1) * (gpaFactor ?? 1) * (stateFactor ?? 1),
    MIN_PERCENT,
    MAX_PERCENT,
  );

  return { percent, testFactor, gpaFactor, stateFactor, testPosition: scorePosition, gpaPosition };
}

/** Full odds estimate with plain-English reasons for UI display. */
export function computeOdds(profile: StudentProfile, college: Collegeish & { testPolicy?: string | null }): OddsResult {
  const breakdown = computeBreakdown(profile, college);
  const band = classifyPercent(breakdown.percent);
  const reasons: string[] = [];

  reasons.push(
    `${college.name} admits about ${formatPercent(college.acceptanceRate, 0)} of applicants in the latest federal data year.`,
  );

  if (breakdown.testPosition !== null) {
    if (profile.testMode === 'sat' && profile.sat !== null && college.sat25 !== null && college.sat75 !== null) {
      const p = breakdown.testPosition;
      if (p >= 1) {
        reasons.push(`Your ${formatNumber(profile.sat)} SAT is above their reported 75th percentile (${formatNumber(college.sat75)}).`);
      } else if (p >= 0) {
        reasons.push(`Your ${formatNumber(profile.sat)} SAT sits inside their middle 50% (${formatNumber(college.sat25)}–${formatNumber(college.sat75)}).`);
      } else {
        reasons.push(`Your ${formatNumber(profile.sat)} SAT is below their 25th percentile (${formatNumber(college.sat25)}).`);
      }
    } else if (profile.testMode === 'act' && profile.act !== null && college.act25 !== null && college.act75 !== null) {
      const p = breakdown.testPosition;
      if (p >= 1) {
        reasons.push(`Your ${profile.act} ACT is above their reported 75th percentile (${college.act75}).`);
      } else if (p >= 0) {
        reasons.push(`Your ${profile.act} ACT sits inside their middle 50% (${college.act25}–${college.act75}).`);
      } else {
        reasons.push(`Your ${profile.act} ACT is below their 25th percentile (${college.act25}).`);
      }
    }
  } else if (profile.testMode === 'optional') {
    reasons.push('You are comparing as a test-optional applicant, so GPA and the acceptance rate carry the estimate.');
  } else if (college.sat25 === null || college.sat75 === null) {
    reasons.push('This college does not report an SAT range in the federal archive, so GPA and the acceptance rate carry the estimate.');
  }

  if (breakdown.gpaPosition !== null && college.gpaLow !== null && college.gpaHigh !== null) {
    const q = breakdown.gpaPosition;
    const range = `${formatGpa(college.gpaLow)}–${formatGpa(college.gpaHigh)}`;
    if (q >= 1) {
      reasons.push(`Your ${formatGpa(profile.gpa)} GPA is above their planning GPA profile (${range}).`);
    } else if (q >= 0) {
      reasons.push(`Your ${formatGpa(profile.gpa)} GPA sits inside their planning GPA profile (${range}).`);
    } else {
      reasons.push(`Your ${formatGpa(profile.gpa)} GPA is below their planning GPA profile (${range}).`);
    }
  }

  if (breakdown.stateFactor !== null) {
    reasons.push(`You are an in-state applicant for this public university in ${stateName(college.state)}.`);
  } else if (profile.homeState && college.type === 'public' && profile.homeState !== college.state) {
    reasons.push(`You would apply out-of-state; ${college.stateName} publics sometimes admit in-state students at a higher rate.`);
  }

  return {
    band,
    percent: Math.round(breakdown.percent),
    scorePosition: breakdown.testPosition,
    gpaPosition: breakdown.gpaPosition,
    reasons,
  };
}

/** Plain band description used across the UI. */
export function bandDescription(band: OddsBand): string {
  switch (band) {
    case 'safety':
      return 'High odds — your academics sit comfortably above this college’s reported profile.';
    case 'target':
      return 'Realistic match — your academics fall inside this college’s reported range.';
    default:
      return 'Competitive — this school admits few applicants, or your academics sit below its reported range.';
  }
}

/**
 * Build-time classification for the SAT bracket pages. A bracket score is
 * grouped against each college's reported 25th–75th SAT band:
 *
 *   safety  — score sits above the 75th percentile
 *   target  — score sits inside the 25th–75th range
 *   reach   — score sits slightly below the 25th percentile (within REACH_WINDOW)
 *
 * Colleges whose 25th percentile is more than REACH_WINDOW points above the
 * bracket score, or that report no SAT band at all, are not grouped.
 */
export const REACH_WINDOW = 150;

export function classifySatBracket(score: number, college: Pick<CollegeRecord, 'sat25' | 'sat75'>): OddsBand | null {
  const { sat25, sat75 } = college;
  if (sat25 === null || sat75 === null) return null;
  if (score > sat75) return 'safety';
  if (score >= sat25) return 'target';
  if (sat25 - score <= REACH_WINDOW) return 'reach';
  return null;
}

/** Type guard used by the client bundle where only CollegeLite is available. */
export function asCollegeLite(record: CollegeRecord): CollegeLite {
  return {
    slug: record.slug,
    name: record.name,
    city: record.city,
    state: record.state,
    stateName: record.stateName,
    type: record.type,
    acceptanceRate: record.acceptanceRate,
    sat25: record.sat25,
    sat75: record.sat75,
    act25: record.act25,
    act75: record.act75,
    gpaLow: record.gpaLow,
    gpaMid: record.gpaMid,
    gpaHigh: record.gpaHigh,
    testPolicy: record.testPolicy,
    undergrads: record.undergrads,
    costOfAttendance: record.costOfAttendance,
  };
}
