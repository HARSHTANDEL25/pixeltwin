import type { TowCalculatorEntry } from "@/types/sections";
import { towAssumptions } from "@/data/towing/assumptions";
import { dmaxVariants } from "@/data/towing/dmax-variants";
import { DMAX_SPECS_READ_ON, DMAX_SPECS_SOURCE } from "@/data/towing/source";

/**
 * Calculator copy. Templates fill {placeholders} at render time (src/lib/template.ts).
 * Masses are written "{x}kg" with no space, as isuzuute.com.au does ("3,500kg", "75kg").
 */
export const towCalculator: TowCalculatorEntry = {
  id: "tow-calculator",
  type: "sectionTowCalculator",
  copy: {
    heading: "Which D-MAX can tow it?",
    intro:
      "Tell us what you’re towing and how much it weighs loaded. We’ll check it against every D-MAX in the range: braked towing capacity, towball download, payload (GVM) and Gross Combination Mass (GCM).",
    formHeading: "What are you towing?",
    trailerTypeLegend: "Trailer type",
    trailerMassLabel: "Loaded trailer weight",
    trailerMassHint: "The trailer’s weight with everything in it (its ATM). Check the trailer’s compliance plate or weigh it.",
    brakesLegend: "Does the trailer have brakes?",
    brakedLabel: "Yes, braked",
    unbrakedLabel: "No, unbraked",
    towballLabel: "Towball download",
    towballHint: "The weight on the towball. Leave blank and we’ll use {percent}% of the trailer weight.",
    trayLoadLabel: "Load in the tray or cabin",
    trayLoadHint: "Gear, tools and accessories, such as a canopy or bull bar.",
    occupantsLabel: "People on board",
    occupantsHint: "Including the driver, at {kg}kg each.",
    optionalTag: "Optional",
    unit: "kg",
    errors: {
      required: "Enter the loaded trailer weight in kg.",
      notANumber: "Enter a number, for example 2500.",
      negative: "Enter a weight of 0 or more.",
      outOfRange: "Enter between 1 and 5 people.",
    },
    resultsHeading: "Your results",
    resultsHeadingFilled: "Towing your {mass}kg {noun}",
    emptyState: "Enter your loaded trailer weight to see which D-MAX models can tow it.",
    invalidState: "Fix the highlighted fields to see your results.",
    summary: "Of {total} D-MAX models, {parts}.",
    summaryParts: {
      yes: "{count} can tow it with room to spare",
      tight: "{count} can tow it but are close to a limit",
      no: "{count} can’t tow it",
      unknown: "{count} need checking with your dealer",
    },
    listSeparator: ", ",
    listFinalSeparator: " and ",
    verdictLabels: { yes: "Yes", tight: "Tight", no: "No", unknown: "Check" },
    verdictGroupHeadings: {
      yes: "Yes, it can tow it ({count})",
      tight: "Tight: close to a limit ({count})",
      no: "No, over a limit ({count})",
      unknown: "Check with your dealer ({count})",
    },
    checkLabels: {
      towing: "Towing capacity",
      towball: "Towball download",
      payload: "Payload (GVM)",
      gcm: "Gross Combination Mass (GCM)",
    },
    reasons: {
      yes: "Inside every limit, with {spare}kg to spare on the closest one.",
      tight: {
        towing: "Your trailer uses {percent}% of the {limit}kg towing capacity.",
        towball: "Towball download uses {percent}% of the {limit}kg maximum.",
        payload: "People, load and towball download use {percent}% of the {limit}kg payload.",
        gcm: "Ute, load and trailer together use {percent}% of the {limit}kg GCM.",
      },
      no: {
        towing: "Your trailer is {over}kg over the {limit}kg towing capacity.",
        towball: "Towball download is {over}kg over the {limit}kg maximum.",
        payload: "People, load and towball download are {over}kg over the {limit}kg payload.",
        gcm: "Ute, load and trailer together are {over}kg over the {limit}kg GCM.",
      },
      unbrakedOverLegal: "A trailer over {legal}kg must have brakes. Fit trailer brakes to tow it.",
      alsoOver: "Also over: {checks}.",
      unknown: "A figure this check needs isn’t published. Confirm with your Isuzu UTE Dealer.",
    },
    detailsSummary: "See the numbers",
    usedOfLimit: "{used}kg of {limit}kg",
    spare: "{kg}kg spare",
    over: "{kg}kg over",
    notPublished: "Not published",
    unverifiedTag: "Unverified",
    unverifiedNote: "Unverified figures couldn’t be confirmed on isuzuute.com.au. Check them with your dealer.",
    specsSourceNote: "D-MAX figures from {link}, read {date}.",
    specsSourceLinkLabel: DMAX_SPECS_SOURCE.label,
    assumptionsNote:
      "Assumes {kgPerOccupant}kg per person and, if left blank, a towball download of {percent}% of the trailer weight. Results at {tight}% or more of a limit show as tight.",
  },
  trailerTypes: [
    { value: "caravan", label: "Caravan", noun: "caravan" },
    { value: "boat", label: "Boat", noun: "boat and trailer" },
    { value: "horseFloat", label: "Horse float", noun: "horse float" },
    { value: "trailer", label: "Trailer", noun: "trailer" },
  ],
  variants: dmaxVariants,
  assumptions: towAssumptions,
  specsSource: DMAX_SPECS_SOURCE,
  specsReadOn: DMAX_SPECS_READ_ON,
};
