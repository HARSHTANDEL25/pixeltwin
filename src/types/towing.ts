/**
 * Towing calculator types: D-MAX spec figures, calculator inputs and results.
 * Shared by the data layer (src/data/dmax-specs.ts), the pure logic (src/lib/towing.ts)
 * and the TowCalculator section.
 */

/** "verified" = read on the public isuzuute.com.au page named in `sourceUrl`. */
export type SpecStatus = "verified" | "unverified";

/** One spec value with its provenance. `value: null` = not published / not found. */
export interface SpecFigure {
  value: number | null;
  status: SpecStatus;
  sourceUrl: string;
  /** ISO date the value was read, e.g. "2026-11-29". */
  readOn: string;
  note?: string;
}

export type Drive = "4x2" | "4x4";

export interface DmaxVariant {
  id: string;
  /** Display name, e.g. "X-TERRAIN 4x4 Crew Cab Ute". */
  name: string;
  grade: string;
  drive: Drive;
  cab: string;
  body: string;
  engine: string;
  brakedTowing: SpecFigure;
  unbrakedTowing: SpecFigure;
  gvm: SpecFigure;
  gcm: SpecFigure;
  kerbWeight: SpecFigure;
  /** Isuzu defines payload as GVM minus kerb weight. */
  payload: SpecFigure;
  towballDownload: SpecFigure;
}

export type TrailerType = "caravan" | "boat" | "horseFloat" | "trailer";

export interface TowInputs {
  trailerType: TrailerType;
  /** Loaded trailer weight (ATM) in kg. */
  trailerMassKg: number;
  trailerBraked: boolean;
  /** Known towball download in kg; null = estimate from the trailer weight. */
  towballKg: number | null;
  trayLoadKg: number;
  /** People on board, driver included. */
  occupants: number;
}

/** Calculation assumptions. Shown in the UI, never presented as Isuzu figures. */
export interface TowAssumptions {
  kgPerOccupant: number;
  /** Towball download estimate as a share of trailer weight when the owner doesn't know it (0.1 = 10%). */
  towballEstimateRatio: number;
  /** A limit used at or above this share (0.9 = 90%) is "tight". */
  tightRatio: number;
  /** Trailers heavier than this must have brakes (Australian Design Rules). */
  unbrakedLegalLimitKg: number;
}

export type Verdict = "yes" | "tight" | "no" | "unknown";

export type CheckKey = "towing" | "towball" | "payload" | "gcm";

export interface CheckResult {
  key: CheckKey;
  verdict: Verdict;
  /** null when the figure isn't published. */
  limitKg: number | null;
  usedKg: number;
  /** limit - used; negative = over. null when the limit is unknown. */
  marginKg: number | null;
  /** True when any spec figure behind this check is unverified or missing. */
  unverified: boolean;
  /** Towing check only: the trailer is unbraked and heavier than the legal unbraked limit. */
  unbrakedOverLegalLimit?: boolean;
}

export interface VariantResult {
  variantId: string;
  verdict: Verdict;
  checks: CheckResult[];
  /** The check that decided the verdict (worst first, then tightest). */
  decidingCheck: CheckKey;
  unverified: boolean;
}

export type InputError = "required" | "notANumber" | "negative" | "outOfRange";
