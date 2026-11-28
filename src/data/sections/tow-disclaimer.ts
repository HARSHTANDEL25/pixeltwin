import type { TowDisclaimerEntry } from "@/types/sections";
import { towAssumptions } from "@/data/towing/assumptions";
import { DMAX_SPECS_READ_ON, DMAX_SPECS_SOURCE } from "@/data/towing/source";

const percent = Math.round(towAssumptions.towballEstimateRatio * 100);
const readOn = new Date(`${DMAX_SPECS_READ_ON}T00:00:00Z`).toLocaleDateString("en-AU", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const towDisclaimer: TowDisclaimerEntry = {
  id: "tow-disclaimer",
  type: "sectionTowDisclaimer",
  heading: "Disclaimer",
  defaultOpen: true,
  paragraphs: [
    "This calculator should be used for indicative purposes only. It is not a substitute for checking your own vehicle and trailer. Always confirm towing capacity, Gross Vehicle Mass (GVM), Gross Combination Mass (GCM) and maximum towball download in your vehicle’s Owner’s & Driver’s Manual or with your local Isuzu UTE Dealer before you tow. Exceeding your vehicle’s maximum allowable limits is illegal and dangerous and will potentially void the vehicle’s warranty. Maximum towing capacity is subject to State and Territory regulations.",
    "+3.5-tonne braked towing capacity on all D-MAX models when fitted with a genuine Isuzu UTE tow bar kit or tow tongue kit and an Electronic Brake Controller. ^Kerb weight - unladen mass of vehicle & full tank of fuel. ~Payload - Gross Vehicle Mass minus kerb weight.",
    `Specification figures were read from ${DMAX_SPECS_SOURCE.label} on ${readOn} and may have changed since. Results assume ${towAssumptions.kgPerOccupant}kg per person on board and, where no towball download is entered, ${percent}% of the loaded trailer weight. Accessories such as canopies, bull bars, tow bars and trays, plus water, fuel and luggage, all add weight and reduce the payload available. The weights you enter are your responsibility and any inaccuracies will change the results.`,
    "This page is an independent proof of concept. It is not published or endorsed by Isuzu UTE Australia.",
  ],
  links: [DMAX_SPECS_SOURCE],
};
