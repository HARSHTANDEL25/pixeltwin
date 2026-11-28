"use client";

import { useDeferredValue, useId, useMemo, useState, type ReactNode } from "react";
import { AlertIcon, CheckIcon, ChevronDownIcon, CrossIcon, QuestionIcon } from "@/components/icons";
import { countVerdicts, evaluateAll, parseKg } from "@/lib/towing";
import { formatKg, marginText, percentUsed, reasonText, usageText } from "@/lib/towing-format";
import { fillTemplate, renderTemplate } from "@/lib/template";
import { cn } from "@/lib/utils";
import type { LinkItem } from "@/types/content";
import type { TowCalculatorCopy, TrailerTypeOption } from "@/types/sections";
import type {
  CheckResult,
  DmaxVariant,
  InputError,
  TowAssumptions,
  TowInputs,
  TrailerType,
  Verdict,
  VariantResult,
} from "@/types/towing";

type Props = {
  copy: TowCalculatorCopy;
  trailerTypes: TrailerTypeOption[];
  variants: DmaxVariant[];
  assumptions: TowAssumptions;
  specsSource: LinkItem;
  /** Already formatted for display (formatted on the server, so no hydration mismatch). */
  specsReadOnLabel: string;
};

type Field = "trailerMass" | "towball" | "trayLoad" | "occupants";
type FormState = {
  trailerType: TrailerType;
  trailerMass: string;
  trailerBraked: boolean;
  towball: string;
  trayLoad: string;
  occupants: string;
};

const MAX_OCCUPANTS = 5;
const VERDICT_ORDER: Verdict[] = ["yes", "tight", "no", "unknown"];

const verdictText: Record<Verdict, string> = {
  yes: "text-verdict-yes",
  tight: "text-verdict-tight",
  no: "text-verdict-no",
  unknown: "text-verdict-unknown",
};
const verdictBg: Record<Verdict, string> = {
  yes: "bg-verdict-yes",
  tight: "bg-verdict-tight",
  no: "bg-verdict-no",
  unknown: "bg-verdict-unknown",
};
const verdictBorder: Record<Verdict, string> = {
  yes: "border-l-verdict-yes",
  tight: "border-l-verdict-tight",
  no: "border-l-verdict-no",
  unknown: "border-l-verdict-unknown",
};

function VerdictIcon({ verdict, className }: { verdict: Verdict; className?: string }) {
  if (verdict === "yes") return <CheckIcon className={className} />;
  if (verdict === "tight") return <AlertIcon className={className} />;
  if (verdict === "no") return <CrossIcon className={className} />;
  return <QuestionIcon className={className} />;
}

/** Form strings → TowInputs, or the per-field errors. `empty` = no trailer weight yet. */
function parseForm(form: FormState): {
  inputs: TowInputs | null;
  errors: Partial<Record<Field, InputError>>;
  empty: boolean;
} {
  const errors: Partial<Record<Field, InputError>> = {};
  const mass = parseKg(form.trailerMass, null);
  const empty = mass.error === "required";
  if (mass.error && !empty) errors.trailerMass = mass.error;

  const towball = form.towball.trim() === "" ? { value: null } : parseKg(form.towball, 0);
  if (towball.error) errors.towball = towball.error;

  const tray = parseKg(form.trayLoad, 0);
  if (tray.error) errors.trayLoad = tray.error;

  const occ = parseKg(form.occupants, 1);
  if (occ.error) errors.occupants = occ.error;
  else if (occ.value === null || !Number.isInteger(occ.value) || occ.value < 1 || occ.value > MAX_OCCUPANTS) {
    errors.occupants = "outOfRange";
  }

  if (empty || Object.keys(errors).length) return { inputs: null, errors, empty };
  return {
    inputs: {
      trailerType: form.trailerType,
      trailerMassKg: mass.value as number,
      trailerBraked: form.trailerBraked,
      towballKg: towball.value,
      trayLoadKg: tray.value as number,
      occupants: occ.value as number,
    },
    errors,
    empty,
  };
}

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

function KgField(props: {
  id: string;
  label: string;
  hint: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  optionalTag?: string;
  qa: string;
  inputMode?: "numeric" | "decimal";
}) {
  const hintId = `${props.id}-hint`;
  const errorId = `${props.id}-error`;
  return (
    <div>
      <label htmlFor={props.id} className="flex items-baseline justify-between gap-[8px] text-[15px]/[20px] font-bold text-ink">
        {props.label}
        {props.optionalTag ? <span className="text-[13px]/[20px] font-normal text-muted">{props.optionalTag}</span> : null}
      </label>
      <p id={hintId} className="mt-[4px] text-[13px]/[18px] text-muted">
        {props.hint}
      </p>
      <div className="relative mt-[8px]">
        <input
          id={props.id}
          type="text"
          inputMode={props.inputMode ?? "numeric"}
          autoComplete="off"
          value={props.value}
          onChange={(e) => props.onChange(e.target.value)}
          aria-invalid={props.error ? true : undefined}
          aria-describedby={props.error ? `${hintId} ${errorId}` : hintId}
          data-qa-interaction={props.qa}
          className={cn(
            "h-[48px] w-full border bg-white pr-[48px] pl-[16px] text-[16px]/[24px] text-ink",
            "focus:outline-2 focus:outline-offset-0 focus:outline-ink",
            props.error ? "border-verdict-no" : "border-line",
          )}
        />
        {props.unit ? (
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 right-[16px] -translate-y-1/2 text-[15px]/[20px] text-muted">
            {props.unit}
          </span>
        ) : null}
      </div>
      {props.error ? (
        <p id={errorId} className="mt-[6px] text-[13px]/[18px] font-bold text-verdict-no">
          {props.error}
        </p>
      ) : null}
    </div>
  );
}

/** Radio styled as one of the site's selectable tiles; the native input stays focusable. */
function RadioTile(props: {
  name: string;
  value: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  qa: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "relative flex h-[48px] cursor-pointer items-center justify-center border border-line bg-white px-[12px] text-center font-rift-bold text-[16px]/[16px] text-ink uppercase transition-colors",
        "hover:border-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-isuzu-red",
        props.className,
      )}
    >
      <input
        type="radio"
        name={props.name}
        value={props.value}
        checked={props.checked}
        onChange={props.onChange}
        data-qa-interaction={props.qa}
        className="sr-only"
      />
      {props.label}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Results                                                             */
/* ------------------------------------------------------------------ */

function CheckRow({ check, copy }: { check: CheckResult; copy: TowCalculatorCopy }) {
  const pct = Math.min(percentUsed(check), 100);
  return (
    <li className="py-[10px] first:pt-0 last:pb-0">
      <div className="flex items-baseline justify-between gap-[12px]">
        <span className="text-[14px]/[20px] font-bold text-ink">
          {copy.checkLabels[check.key]}
          {check.unverified ? (
            <span className="ml-[6px] inline-block border border-verdict-tight px-[4px] text-[11px]/[16px] font-bold tracking-[0.04em] text-verdict-tight uppercase">
              {copy.unverifiedTag}
            </span>
          ) : null}
        </span>
        <span className={cn("shrink-0 text-[13px]/[20px] font-bold", verdictText[check.verdict])}>
          {copy.verdictLabels[check.verdict]}
        </span>
      </div>
      <div aria-hidden="true" className="mt-[6px] h-[6px] w-full bg-panel">
        {/* Width is the measured share of the limit: a dynamic value, so inline style. */}
        <div className={cn("h-full", verdictBg[check.verdict])} style={{ width: `${pct}%` }} />
      </div>
      <div className="mt-[4px] flex justify-between gap-[12px] text-[13px]/[18px] text-muted">
        <span>{usageText(check, copy)}</span>
        <span className={check.marginKg !== null && check.marginKg < 0 ? "font-bold text-verdict-no" : undefined}>
          {marginText(check, copy)}
        </span>
      </div>
    </li>
  );
}

function VariantCard(props: {
  variant: DmaxVariant;
  result: VariantResult;
  copy: TowCalculatorCopy;
  assumptions: TowAssumptions;
}) {
  const { variant, result, copy } = props;
  const meta = [variant.engine, variant.drive, variant.cab, variant.body].filter(Boolean).join(" · ");
  return (
    <li className={cn("flex flex-col border border-l-[4px] border-line bg-white p-[16px]", verdictBorder[result.verdict])}>
      <div className="flex items-start justify-between gap-[12px]">
        <div>
          <h5 className="font-rift-bold text-[18px]/[20px] text-ink uppercase">{variant.name}</h5>
          <p className="mt-[4px] text-[13px]/[18px] text-muted">{meta}</p>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-[4px] rounded-full py-[5px] pr-[12px] pl-[8px] font-rift-bold text-[14px]/[14px] text-white uppercase",
            verdictBg[result.verdict],
          )}
        >
          <VerdictIcon verdict={result.verdict} className="size-[14px]" />
          {copy.verdictLabels[result.verdict]}
        </span>
      </div>
      <p className="mt-[10px] text-[15px]/[22px] text-ink">{reasonText(result, copy, props.assumptions)}</p>
      <details className="group mt-[10px]">
        <summary
          data-qa-interaction={`tow-details-${variant.id}`}
          className="inline-flex cursor-pointer list-none items-center gap-[6px] text-[14px]/[20px] font-bold text-isuzu-red hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink [&::-webkit-details-marker]:hidden"
        >
          {copy.detailsSummary}
          <ChevronDownIcon className="size-[10px] transition-transform group-open:rotate-180" />
        </summary>
        <ul className="mt-[12px] divide-y divide-line" data-qa-controlled={`tow-details-${variant.id}`}>
          {result.checks.map((c) => (
            <CheckRow key={c.key} check={c} copy={copy} />
          ))}
        </ul>
      </details>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/* Tool                                                                */
/* ------------------------------------------------------------------ */

export function TowCalculatorTool({ copy, trailerTypes, variants, assumptions, specsSource, specsReadOnLabel }: Props) {
  const uid = useId();
  const [form, setForm] = useState<FormState>({
    trailerType: trailerTypes[0]?.value ?? "caravan",
    trailerMass: "",
    trailerBraked: true,
    towball: "",
    trayLoad: "",
    occupants: "1",
  });
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  const deferredForm = useDeferredValue(form);
  const parsed = useMemo(() => parseForm(deferredForm), [deferredForm]);
  const results = useMemo(
    () => (parsed.inputs ? evaluateAll(variants, parsed.inputs, assumptions) : null),
    [parsed.inputs, variants, assumptions],
  );
  const fieldErrors = parseForm(form).errors; // immediate, so errors track typing

  const counts = results ? countVerdicts(results) : null;
  const percent = Math.round(assumptions.towballEstimateRatio * 100);
  const noun = trailerTypes.find((t) => t.value === deferredForm.trailerType)?.noun ?? "";
  const byId = new Map(variants.map((v) => [v.id, v]));
  const anyUnverified = results?.some((r) => r.unverified) ?? false;

  const errorText = (f: Field) => (fieldErrors[f] ? copy.errors[fieldErrors[f]] : undefined);

  let status: ReactNode;
  if (parsed.empty && !Object.keys(parsed.errors).length) status = copy.emptyState;
  else if (!results || !counts) status = copy.invalidState;
  else {
    const parts = VERDICT_ORDER.filter((v) => counts[v] > 0).map((v) => fillTemplate(copy.summaryParts[v], { count: counts[v] }));
    const joined =
      parts.length > 1 ? `${parts.slice(0, -1).join(copy.listSeparator)}${copy.listFinalSeparator}${parts.at(-1)}` : parts.join("");
    status = fillTemplate(copy.summary, { total: results.length, parts: joined });
  }

  return (
    <div className="mt-[32px] grid gap-[32px] lg:mt-[48px] lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start lg:gap-[40px]">
      {/* ---- Form ---- */}
      <form
        className="bg-panel p-[20px] md:p-[32px] lg:sticky lg:top-[24px] lg:p-[28px]"
        aria-labelledby={`${uid}-form-heading`}
        onSubmit={(e) => e.preventDefault()}
        noValidate
      >
        <h3 id={`${uid}-form-heading`} className="font-rift-demi text-[24px]/[24px] text-ink uppercase">
          {copy.formHeading}
        </h3>

        <fieldset className="mt-[20px]">
          <legend className="text-[15px]/[20px] font-bold text-ink">{copy.trailerTypeLegend}</legend>
          <div className="mt-[8px] grid grid-cols-2 gap-[8px] md:grid-cols-4 lg:grid-cols-2">
            {trailerTypes.map((t) => (
              <RadioTile
                key={t.value}
                name={`${uid}-trailer-type`}
                value={t.value}
                checked={form.trailerType === t.value}
                onChange={() => set("trailerType", t.value)}
                label={t.label}
                qa={`tow-type-${t.value}`}
              />
            ))}
          </div>
        </fieldset>

        <div className="mt-[20px] grid gap-[20px] md:grid-cols-2 md:gap-x-[24px] lg:grid-cols-1">
          <KgField
            id={`${uid}-mass`}
            label={copy.trailerMassLabel}
            hint={copy.trailerMassHint}
            unit={copy.unit}
            value={form.trailerMass}
            onChange={(v) => set("trailerMass", v)}
            error={errorText("trailerMass")}
            qa="tow-mass"
          />

          <fieldset>
            <legend className="text-[15px]/[20px] font-bold text-ink">{copy.brakesLegend}</legend>
            <div className="mt-[8px] grid grid-cols-2 gap-[8px]">
              <RadioTile
                name={`${uid}-brakes`}
                value="braked"
                checked={form.trailerBraked}
                onChange={() => set("trailerBraked", true)}
                label={copy.brakedLabel}
                qa="tow-braked"
              />
              <RadioTile
                name={`${uid}-brakes`}
                value="unbraked"
                checked={!form.trailerBraked}
                onChange={() => set("trailerBraked", false)}
                label={copy.unbrakedLabel}
                qa="tow-unbraked"
              />
            </div>
          </fieldset>

          <KgField
            id={`${uid}-towball`}
            label={copy.towballLabel}
            hint={fillTemplate(copy.towballHint, { percent })}
            unit={copy.unit}
            value={form.towball}
            onChange={(v) => set("towball", v)}
            error={errorText("towball")}
            optionalTag={copy.optionalTag}
            qa="tow-towball"
          />
          <KgField
            id={`${uid}-tray`}
            label={copy.trayLoadLabel}
            hint={copy.trayLoadHint}
            unit={copy.unit}
            value={form.trayLoad}
            onChange={(v) => set("trayLoad", v)}
            error={errorText("trayLoad")}
            optionalTag={copy.optionalTag}
            qa="tow-tray"
          />
          <KgField
            id={`${uid}-occupants`}
            label={copy.occupantsLabel}
            hint={fillTemplate(copy.occupantsHint, { kg: assumptions.kgPerOccupant })}
            unit=""
            value={form.occupants}
            onChange={(v) => set("occupants", v)}
            error={errorText("occupants")}
            optionalTag={copy.optionalTag}
            qa="tow-occupants"
          />
        </div>
      </form>

      {/* ---- Results ---- */}
      <div aria-labelledby={`${uid}-results-heading`} role="region" data-qa-controlled="tow-mass">
        <h3 id={`${uid}-results-heading`} className="font-rift-demi text-[24px]/[24px] text-ink uppercase lg:text-[28px]/[28px]">
          {results && parsed.inputs
            ? fillTemplate(copy.resultsHeadingFilled, { mass: formatKg(parsed.inputs.trailerMassKg), noun })
            : copy.resultsHeading}
        </h3>

        {/* One live region for every state: empty prompt, fix-the-fields, or the verdict summary. */}
        <p
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={cn(
            "mt-[12px] text-[16px]/[24px]",
            counts ? "text-ink" : "border border-dashed border-line px-[20px] py-[32px] text-center text-[15px]/[22px] text-muted",
          )}
        >
          {status}
        </p>

        {counts ? (
          <ul className="mt-[16px] flex flex-wrap gap-[8px]" aria-hidden="true">
            {VERDICT_ORDER.filter((v) => counts[v] > 0).map((v) => (
              <li
                key={v}
                className={cn(
                  "inline-flex items-center gap-[6px] rounded-full py-[6px] pr-[14px] pl-[10px] font-rift-bold text-[15px]/[15px] text-white uppercase",
                  verdictBg[v],
                )}
              >
                <VerdictIcon verdict={v} className="size-[14px]" />
                {copy.verdictLabels[v]} {counts[v]}
              </li>
            ))}
          </ul>
        ) : null}

        {results
          ? VERDICT_ORDER.map((verdict) => {
              const group = results.filter((r) => r.verdict === verdict);
              if (!group.length) return null;
              return (
                <section key={verdict} aria-labelledby={`${uid}-group-${verdict}`} data-verdict={verdict} className="mt-[28px]">
                  <h4
                    id={`${uid}-group-${verdict}`}
                    className={cn("flex items-center gap-[8px] font-rift-bold text-[18px]/[20px] uppercase", verdictText[verdict])}
                  >
                    <VerdictIcon verdict={verdict} className="size-[16px]" />
                    {fillTemplate(copy.verdictGroupHeadings[verdict], { count: group.length })}
                  </h4>
                  <ul className="mt-[12px] grid items-start gap-[12px] md:grid-cols-2">
                    {group.map((r) => {
                      const v = byId.get(r.variantId);
                      return v ? <VariantCard key={r.variantId} variant={v} result={r} copy={copy} assumptions={assumptions} /> : null;
                    })}
                  </ul>
                </section>
              );
            })
          : null}

        <div className="mt-[28px] space-y-[6px] text-[13px]/[19px] text-muted">
          <p>
            {fillTemplate(copy.assumptionsNote, {
              kgPerOccupant: assumptions.kgPerOccupant,
              percent,
              tight: Math.round(assumptions.tightRatio * 100),
            })}
          </p>
          <p>
            {renderTemplate(copy.specsSourceNote, {
              link: (
                <a href={specsSource.href} className="text-isuzu-link underline-offset-2 hover:underline">
                  {copy.specsSourceLinkLabel}
                </a>
              ),
              date: specsReadOnLabel,
            })}
          </p>
          {anyUnverified ? <p>{copy.unverifiedNote}</p> : null}
        </div>
      </div>
    </div>
  );
}
