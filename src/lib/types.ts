/** Normalized college record from the federal archive (IPEDS / College Scorecard). */
export interface CollegeRecord {
  slug: string;
  name: string;
  city: string | null;
  state: string;
  stateName: string;
  type: 'public' | 'private';
  acceptanceRate: number | null;
  sat25: number | null;
  sat75: number | null;
  satSource: string | null;
  act25: number | null;
  act75: number | null;
  actSource: string | null;
  gpaLow: number | null;
  gpaMid: number | null;
  gpaHigh: number | null;
  gpaProfile: number[] | null;
  testPolicy: string | null;
  undergrads: number | null;
  costOfAttendance: number | null;
  netPriceAfterAid: number | null;
  graduationRate: number | null;
  medianEarnings: number | null;
  setting: string | null;
  officialSite: string | null;
  dataYear: number | null;
  source: string;
  scorecardUrl: string | null;
  applied?: number | null;
  admitted?: number | null;
  enrolled?: number | null;
  yieldPercent?: number | null;
  collegeCalcUrl?: string | null;
}

/** Compact record shipped to the browser for the odds engine and list builder. */
export interface CollegeLite {
  slug: string;
  name: string;
  city: string | null;
  state: string;
  stateName: string;
  type: 'public' | 'private';
  acceptanceRate: number | null;
  sat25: number | null;
  sat75: number | null;
  act25: number | null;
  act75: number | null;
  gpaLow: number | null;
  gpaMid: number | null;
  gpaHigh: number | null;
  testPolicy: string | null;
  undergrads: number | null;
  costOfAttendance: number | null;
}

export type OddsBand = 'safety' | 'target' | 'reach';

export interface StudentProfile {
  gpa: number;
  testMode: 'sat' | 'act' | 'optional';
  sat: number | null;
  act: number | null;
  homeState: string;
}

export interface OddsResult {
  band: OddsBand;
  percent: number;
  scorePosition: number | null;
  gpaPosition: number | null;
  reasons: string[];
}

export interface StateSummary {
  code: string;
  name: string;
  count: number;
  avgAcceptanceRate: number | null;
  avgSat25: number | null;
  avgSat75: number | null;
}
