import type { TowAssumptions } from "@/types/towing";

/**
 * Calculation assumptions. These are NOT Isuzu figures: the UI states each one next to
 * the results so the owner can see what the answer depends on.
 */
export const towAssumptions: TowAssumptions = {
  /** Weight allowed per person on board, driver included. A common payload-calculator allowance. */
  kgPerOccupant: 75,
  /** Towball download estimate when the owner leaves it blank: the usual 10% rule of thumb. */
  towballEstimateRatio: 0.1,
  /** At or above 90% of any limit the result is "tight". */
  tightRatio: 0.9,
  /** Australian Design Rules: a trailer over 750 kg loaded must have brakes. */
  unbrakedLegalLimitKg: 750,
};
