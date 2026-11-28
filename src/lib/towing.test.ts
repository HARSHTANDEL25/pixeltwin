/**
 * Unit tests for the towing logic. Run: `npm test` (node --test, native TypeScript stripping).
 * Fixtures are synthetic round numbers, so the tests don't move when the spec data is updated.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  checkVerdict,
  countVerdicts,
  evaluateVariant,
  parseKg,
  payloadLimitKg,
  towballDownloadKg,
  worstVerdict,
} from "./towing.ts";
import type { DmaxVariant, SpecFigure, TowAssumptions, TowInputs } from "../types/towing.ts";

const fig = (value: number | null, status: SpecFigure["status"] = "verified"): SpecFigure => ({
  value,
  status,
  sourceUrl: "https://example.test/spec",
  readOn: "2026-11-29",
});

// GVM 3000 - kerb 2000 = 1000 kg payload; GCM 6000.
const variant = (over: Partial<DmaxVariant> = {}): DmaxVariant => ({
  id: "test-4x4",
  name: "Test 4x4",
  grade: "TEST",
  drive: "4x4",
  cab: "Crew Cab",
  body: "Ute",
  engine: "3.0L",
  brakedTowing: fig(3500),
  unbrakedTowing: fig(750),
  gvm: fig(3000),
  gcm: fig(6000),
  kerbWeight: fig(2000),
  payload: fig(1000),
  towballDownload: fig(350),
  ...over,
});

const A: TowAssumptions = { kgPerOccupant: 75, towballEstimateRatio: 0.1, tightRatio: 0.9, unbrakedLegalLimitKg: 750 };

const inputs = (over: Partial<TowInputs> = {}): TowInputs => ({
  trailerType: "caravan",
  trailerMassKg: 1500,
  trailerBraked: true,
  towballKg: null,
  trayLoadKg: 0,
  occupants: 1,
  ...over,
});

const check = (r: ReturnType<typeof evaluateVariant>, key: string) => {
  const c = r.checks.find((x) => x.key === key);
  assert.ok(c, `missing check ${key}`);
  return c;
};

describe("checkVerdict", () => {
  it("is yes below the tight threshold", () => assert.equal(checkVerdict(899, 1000, 0.9), "yes"));
  it("is tight at exactly the tight threshold", () => assert.equal(checkVerdict(900, 1000, 0.9), "tight"));
  it("is tight at exactly the limit", () => assert.equal(checkVerdict(1000, 1000, 0.9), "tight"));
  it("is no 1 kg over the limit", () => assert.equal(checkVerdict(1001, 1000, 0.9), "no"));
  it("is unknown without a limit", () => assert.equal(checkVerdict(1, null, 0.9), "unknown"));
});

describe("worstVerdict", () => {
  it("ranks no > unknown > tight > yes", () => {
    assert.equal(worstVerdict(["yes", "tight", "unknown", "no"]), "no");
    assert.equal(worstVerdict(["yes", "tight", "unknown"]), "unknown");
    assert.equal(worstVerdict(["yes", "tight"]), "tight");
    assert.equal(worstVerdict(["yes"]), "yes");
    assert.equal(worstVerdict([]), "yes");
  });
});

describe("towballDownloadKg", () => {
  it("uses the owner's figure when given", () => assert.equal(towballDownloadKg(inputs({ towballKg: 180 }), A), 180));
  it("estimates 10% of trailer weight, rounded", () => assert.equal(towballDownloadKg(inputs({ trailerMassKg: 2345 }), A), 235));
  it("uses an explicit 0 rather than estimating", () => assert.equal(towballDownloadKg(inputs({ towballKg: 0 }), A), 0));
});

describe("evaluateVariant: clear yes", () => {
  it("passes a 1500 kg braked boat with one person", () => {
    const r = evaluateVariant(variant(), inputs({ trailerType: "boat" }), A);
    assert.equal(r.verdict, "yes");
    assert.equal(r.unverified, false);
    assert.deepEqual(
      r.checks.map((c) => [c.key, c.usedKg, c.limitKg]),
      [
        ["towing", 1500, 3500],
        ["towball", 150, 350],
        ["payload", 75 + 150, 1000],
        ["gcm", 2000 + 75 + 1500, 6000],
      ],
    );
  });
});

describe("evaluateVariant: over GCM", () => {
  it("fails GCM even when every other limit is fine", () => {
    // 2000 kerb + 4×75 + 380 tray + 3400 trailer = 6080 > 6000. Towball given as 320 (≤ 350).
    // Payload: 300 + 380 + 320 = 1000 = limit → tight, not over.
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 3400, towballKg: 320, trayLoadKg: 380, occupants: 4 }), A);
    assert.equal(check(r, "towing").verdict, "tight"); // 3400 ≥ 0.9 × 3500
    assert.equal(check(r, "towball").verdict, "tight");
    assert.equal(check(r, "payload").verdict, "tight");
    const gcm = check(r, "gcm");
    assert.equal(gcm.verdict, "no");
    assert.equal(gcm.usedKg, 6080);
    assert.equal(gcm.marginKg, -80);
    assert.equal(r.verdict, "no");
    assert.equal(r.decidingCheck, "gcm");
  });

  it("is tight when GCM is within 10%", () => {
    // 2000 + 150 + 0 + 3300 = 5450 ≥ 5400.
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 3300, towballKg: 250, occupants: 2 }), A);
    assert.equal(check(r, "gcm").verdict, "tight");
    assert.equal(r.verdict, "tight");
  });
});

describe("evaluateVariant: over towball download", () => {
  it("fails when the stated towball download exceeds the maximum", () => {
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 2500, towballKg: 360 }), A);
    const tb = check(r, "towball");
    assert.equal(tb.verdict, "no");
    assert.equal(tb.marginKg, -10);
    assert.equal(r.verdict, "no");
    assert.equal(r.decidingCheck, "towball");
  });

  it("fails on the 10% estimate for a 3600 kg trailer (360 > 350), alongside towing capacity", () => {
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 3600 }), A);
    assert.equal(check(r, "towball").verdict, "no");
    assert.equal(check(r, "towing").verdict, "no");
  });

  it("counts towball download against payload", () => {
    // Payload used = 75 + 0 + 350 = 425.
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 3000, towballKg: 350 }), A);
    assert.equal(check(r, "payload").usedKg, 425);
  });
});

describe("evaluateVariant: unbraked trailers", () => {
  it("allows an unbraked trailer up to 750 kg", () => {
    const r = evaluateVariant(variant(), inputs({ trailerType: "trailer", trailerBraked: false, trailerMassKg: 600 }), A);
    const t = check(r, "towing");
    assert.equal(t.limitKg, 750);
    assert.equal(t.verdict, "yes");
    assert.equal(t.unbrakedOverLegalLimit, undefined);
  });

  it("is tight for an unbraked trailer at exactly 750 kg", () => {
    const r = evaluateVariant(variant(), inputs({ trailerBraked: false, trailerMassKg: 750 }), A);
    assert.equal(check(r, "towing").verdict, "tight");
  });

  it("fails an unbraked trailer over 750 kg and flags the legal limit", () => {
    const r = evaluateVariant(variant(), inputs({ trailerType: "trailer", trailerBraked: false, trailerMassKg: 751 }), A);
    const t = check(r, "towing");
    assert.equal(t.verdict, "no");
    assert.equal(t.unbrakedOverLegalLimit, true);
    assert.equal(r.verdict, "no");
    assert.equal(r.decidingCheck, "towing");
  });

  it("caps at the legal limit even if a vehicle were rated higher unbraked", () => {
    const r = evaluateVariant(variant({ unbrakedTowing: fig(1000) }), inputs({ trailerBraked: false, trailerMassKg: 800 }), A);
    assert.equal(check(r, "towing").limitKg, 750);
    assert.equal(check(r, "towing").unbrakedOverLegalLimit, true);
  });

  it("uses a lower unbraked rating when the vehicle has one", () => {
    const r = evaluateVariant(variant({ unbrakedTowing: fig(500) }), inputs({ trailerBraked: false, trailerMassKg: 600 }), A);
    const t = check(r, "towing");
    assert.equal(t.limitKg, 500);
    assert.equal(t.verdict, "no");
    assert.equal(t.unbrakedOverLegalLimit, undefined);
  });

  it("a 3000 kg braked trailer is fine where the same trailer unbraked is not", () => {
    assert.equal(check(evaluateVariant(variant(), inputs({ trailerMassKg: 3000 }), A), "towing").verdict, "yes");
    assert.equal(check(evaluateVariant(variant(), inputs({ trailerMassKg: 3000, trailerBraked: false }), A), "towing").verdict, "no");
  });
});

describe("evaluateVariant: payload / GVM", () => {
  it("fails when people, tray load and towball exceed payload", () => {
    // 5×75 + 500 + 200 = 1075 > 1000.
    const r = evaluateVariant(variant(), inputs({ trailerMassKg: 2000, towballKg: 200, trayLoadKg: 500, occupants: 5 }), A);
    assert.equal(check(r, "payload").verdict, "no");
    assert.equal(check(r, "payload").marginKg, -75);
    assert.equal(r.decidingCheck, "payload");
  });

  it("derives payload from GVM - kerb, falling back to the published payload", () => {
    assert.deepEqual(payloadLimitKg(variant()), { limitKg: 1000, unverified: false });
    assert.deepEqual(payloadLimitKg(variant({ gvm: fig(null, "unverified"), payload: fig(950) })), { limitKg: 950, unverified: false });
  });
});

describe("evaluateVariant: unverified and missing figures", () => {
  it("flags results that rely on an unverified figure but still computes them", () => {
    const r = evaluateVariant(variant({ gcm: fig(6000, "unverified") }), inputs(), A);
    assert.equal(r.verdict, "yes");
    assert.equal(r.unverified, true);
    assert.equal(check(r, "gcm").unverified, true);
    assert.equal(check(r, "towing").unverified, false);
  });

  it("returns unknown (never yes) when a limit is missing", () => {
    const r = evaluateVariant(variant({ towballDownload: fig(null, "unverified") }), inputs(), A);
    assert.equal(check(r, "towball").verdict, "unknown");
    assert.equal(r.verdict, "unknown");
  });

  it("keeps no ahead of unknown", () => {
    const r = evaluateVariant(variant({ towballDownload: fig(null, "unverified") }), inputs({ trailerMassKg: 4000 }), A);
    assert.equal(r.verdict, "no");
  });

  it("can't work out GCM without a kerb weight", () => {
    const r = evaluateVariant(variant({ kerbWeight: fig(null, "unverified"), payload: fig(1000) }), inputs(), A);
    assert.equal(check(r, "gcm").verdict, "unknown");
    assert.equal(check(r, "payload").verdict, "yes");
  });
});

describe("countVerdicts", () => {
  it("counts each verdict", () => {
    const v = variant();
    const results = [
      evaluateVariant(v, inputs(), A),
      evaluateVariant(v, inputs({ trailerMassKg: 3300, towballKg: 250, occupants: 2 }), A),
      evaluateVariant(v, inputs({ trailerMassKg: 4000 }), A),
    ];
    assert.deepEqual(countVerdicts(results), { yes: 1, tight: 1, no: 1, unknown: 0 });
  });
});

describe("parseKg", () => {
  it("parses plain and thousands-separated numbers", () => {
    assert.deepEqual(parseKg("2500", null), { value: 2500 });
    assert.deepEqual(parseKg(" 2,500 ", null), { value: 2500 });
    assert.deepEqual(parseKg("12.5", 0), { value: 12.5 });
  });
  it("uses the fallback for an empty optional field", () => assert.deepEqual(parseKg("", 0), { value: 0 }));
  it("requires a required field", () => assert.deepEqual(parseKg("  ", null), { value: null, error: "required" }));
  it("rejects negatives and text", () => {
    assert.deepEqual(parseKg("-5", 0), { value: null, error: "negative" });
    assert.deepEqual(parseKg("abc", 0), { value: null, error: "notANumber" });
    assert.deepEqual(parseKg("1e3", 0), { value: null, error: "notANumber" });
  });
});
