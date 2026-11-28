/**
 * Towing logic: pure functions, no React, no data imports (unit-tested with `node --test`).
 *
 * For one D-MAX variant and the owner's inputs it runs four checks:
 *   towing   trailer weight vs braked (or unbraked) towing capacity
 *   towball  towball download vs the maximum towball download
 *   payload  occupants + tray load + towball download vs payload (GVM - kerb weight)
 *   gcm      kerb weight + occupants + tray load + trailer weight vs GCM
 * Each check is "no" when over the limit, "tight" at or above `tightRatio` of it,
 * "unknown" when the limit isn't published, otherwise "yes".
 */
import type {
  CheckKey,
  CheckResult,
  DmaxVariant,
  InputError,
  SpecFigure,
  TowAssumptions,
  TowInputs,
  Verdict,
  VariantResult,
} from "@/types/towing";

const SEVERITY: Record<Verdict, number> = { no: 3, unknown: 2, tight: 1, yes: 0 };

export function worstVerdict(verdicts: Verdict[]): Verdict {
  return verdicts.reduce<Verdict>((worst, v) => (SEVERITY[v] > SEVERITY[worst] ? v : worst), "yes");
}

export function checkVerdict(usedKg: number, limitKg: number | null, tightRatio: number): Verdict {
  if (limitKg === null) return "unknown";
  if (usedKg > limitKg) return "no";
  if (usedKg >= limitKg * tightRatio) return "tight";
  return "yes";
}

/** Towball download: the owner's figure when given, else the estimate (rounded to whole kg). */
export function towballDownloadKg(inputs: TowInputs, assumptions: TowAssumptions): number {
  if (inputs.towballKg !== null) return inputs.towballKg;
  return Math.round(inputs.trailerMassKg * assumptions.towballEstimateRatio);
}

const isUnverified = (...figures: SpecFigure[]) =>
  figures.some((f) => f.status !== "verified" || f.value === null);

function makeCheck(
  key: CheckKey,
  usedKg: number,
  limitKg: number | null,
  tightRatio: number,
  unverified: boolean,
): CheckResult {
  return {
    key,
    verdict: checkVerdict(usedKg, limitKg, tightRatio),
    limitKg,
    usedKg,
    marginKg: limitKg === null ? null : limitKg - usedKg,
    unverified,
  };
}

/** Payload limit: GVM - kerb weight when both are known, else the published payload figure. */
export function payloadLimitKg(variant: DmaxVariant): { limitKg: number | null; unverified: boolean } {
  const { gvm, kerbWeight, payload } = variant;
  if (gvm.value !== null && kerbWeight.value !== null) {
    return { limitKg: gvm.value - kerbWeight.value, unverified: isUnverified(gvm, kerbWeight) };
  }
  return { limitKg: payload.value, unverified: isUnverified(payload) };
}

export function towingCheck(variant: DmaxVariant, inputs: TowInputs, a: TowAssumptions): CheckResult {
  const used = inputs.trailerMassKg;
  if (inputs.trailerBraked) {
    return makeCheck("towing", used, variant.brakedTowing.value, a.tightRatio, isUnverified(variant.brakedTowing));
  }
  // An unbraked trailer is capped by the vehicle's unbraked rating AND the legal limit.
  const rated = variant.unbrakedTowing.value;
  const limit = rated === null ? a.unbrakedLegalLimitKg : Math.min(rated, a.unbrakedLegalLimitKg);
  const check = makeCheck("towing", used, limit, a.tightRatio, isUnverified(variant.unbrakedTowing));
  if (used > a.unbrakedLegalLimitKg) return { ...check, verdict: "no", unbrakedOverLegalLimit: true };
  return check;
}

export function towballCheck(variant: DmaxVariant, inputs: TowInputs, a: TowAssumptions): CheckResult {
  const used = towballDownloadKg(inputs, a);
  return makeCheck("towball", used, variant.towballDownload.value, a.tightRatio, isUnverified(variant.towballDownload));
}

export function payloadCheck(variant: DmaxVariant, inputs: TowInputs, a: TowAssumptions): CheckResult {
  const used = inputs.occupants * a.kgPerOccupant + inputs.trayLoadKg + towballDownloadKg(inputs, a);
  const { limitKg, unverified } = payloadLimitKg(variant);
  return makeCheck("payload", used, limitKg, a.tightRatio, unverified);
}

export function gcmCheck(variant: DmaxVariant, inputs: TowInputs, a: TowAssumptions): CheckResult {
  const { kerbWeight, gcm } = variant;
  const unverified = isUnverified(kerbWeight, gcm);
  const loads = inputs.occupants * a.kgPerOccupant + inputs.trayLoadKg + inputs.trailerMassKg;
  if (kerbWeight.value === null) {
    // Without a kerb weight the combined mass can't be worked out.
    return { key: "gcm", verdict: "unknown", limitKg: gcm.value, usedKg: loads, marginKg: null, unverified };
  }
  return makeCheck("gcm", kerbWeight.value + loads, gcm.value, a.tightRatio, unverified);
}

/** Worst verdict first; among equals, the smallest share of the limit left. */
function decidingCheck(checks: CheckResult[]): CheckKey {
  const headroom = (c: CheckResult) => (c.limitKg && c.marginKg !== null ? c.marginKg / c.limitKg : Infinity);
  const sorted = [...checks].sort(
    (x, y) => SEVERITY[y.verdict] - SEVERITY[x.verdict] || headroom(x) - headroom(y),
  );
  return sorted[0].key;
}

export function evaluateVariant(variant: DmaxVariant, inputs: TowInputs, a: TowAssumptions): VariantResult {
  const checks = [
    towingCheck(variant, inputs, a),
    towballCheck(variant, inputs, a),
    payloadCheck(variant, inputs, a),
    gcmCheck(variant, inputs, a),
  ];
  return {
    variantId: variant.id,
    verdict: worstVerdict(checks.map((c) => c.verdict)),
    checks,
    decidingCheck: decidingCheck(checks),
    unverified: checks.some((c) => c.unverified),
  };
}

export function evaluateAll(variants: DmaxVariant[], inputs: TowInputs, a: TowAssumptions): VariantResult[] {
  return variants.map((v) => evaluateVariant(v, inputs, a));
}

export function countVerdicts(results: VariantResult[]): Record<Verdict, number> {
  const counts: Record<Verdict, number> = { yes: 0, tight: 0, no: 0, unknown: 0 };
  for (const r of results) counts[r.verdict]++;
  return counts;
}

/**
 * Parse a form field. Empty → `fallback` (null = required). Returns the number or an error code.
 * Commas and spaces are allowed as thousands separators ("2,500").
 */
export function parseKg(
  raw: string,
  fallback: number | null,
): { value: number | null; error?: InputError } {
  const text = raw.replace(/[\s,]/g, "");
  if (text === "") return fallback === null ? { value: null, error: "required" } : { value: fallback };
  if (!/^\d+(\.\d+)?$/.test(text)) {
    return /^-\d/.test(text) ? { value: null, error: "negative" } : { value: null, error: "notANumber" };
  }
  return { value: Number(text) };
}
