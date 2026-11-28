/**
 * Turns VariantResult data into the one-line "why" and per-check display strings.
 * Pure: all wording comes from the TowCalculatorCopy passed in.
 */
import type { TowCalculatorCopy } from "@/types/sections";
import type { CheckResult, TowAssumptions, VariantResult } from "@/types/towing";
import { fillTemplate } from "./template";

const kgFormat = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 });
export const formatKg = (kg: number) => kgFormat.format(Math.round(kg));

/** Share of the limit used, as a whole percent (0 when the limit is unknown or 0). */
export function percentUsed(check: CheckResult): number {
  if (!check.limitKg) return 0;
  return Math.round((check.usedKg / check.limitKg) * 100);
}

export function reasonText(result: VariantResult, copy: TowCalculatorCopy, a: TowAssumptions): string {
  const check = result.checks.find((c) => c.key === result.decidingCheck) ?? result.checks[0];
  const limit = check.limitKg === null ? "" : formatKg(check.limitKg);
  switch (result.verdict) {
    case "no": {
      const main = check.unbrakedOverLegalLimit
        ? fillTemplate(copy.reasons.unbrakedOverLegal, { legal: formatKg(a.unbrakedLegalLimitKg) })
        : fillTemplate(copy.reasons.no[check.key], { over: formatKg(-(check.marginKg ?? 0)), limit });
      const others = result.checks.filter((c) => c.verdict === "no" && c.key !== check.key).map((c) => copy.checkLabels[c.key]);
      return others.length ? `${main} ${fillTemplate(copy.reasons.alsoOver, { checks: others.join(", ") })}` : main;
    }
    case "tight":
      return fillTemplate(copy.reasons.tight[check.key], { percent: percentUsed(check), limit });
    case "unknown":
      return copy.reasons.unknown;
    default:
      return fillTemplate(copy.reasons.yes, { spare: formatKg(check.marginKg ?? 0) });
  }
}

/** "1,000kg spare" / "200kg over" / "Not published". */
export function marginText(check: CheckResult, copy: TowCalculatorCopy): string {
  if (check.marginKg === null) return copy.notPublished;
  return check.marginKg < 0
    ? fillTemplate(copy.over, { kg: formatKg(-check.marginKg) })
    : fillTemplate(copy.spare, { kg: formatKg(check.marginKg) });
}

/** "2,500kg of 3,500kg" (limit "Not published" when unknown). */
export function usageText(check: CheckResult, copy: TowCalculatorCopy): string {
  return fillTemplate(copy.usedOfLimit, {
    used: formatKg(check.usedKg),
    limit: check.limitKg === null ? copy.notPublished : formatKg(check.limitKg),
  });
}
