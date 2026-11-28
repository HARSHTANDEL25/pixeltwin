import { TowCalculatorTool } from "@/components/ui/TowCalculatorTool";
import type { TowCalculatorEntry } from "@/types/sections";

/** "2026-11-29" → "29 November 2026". */
const formatReadOn = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Server shell: heading and intro. The form and live results are the client leaf below. */
export function TowCalculator(props: TowCalculatorEntry) {
  const { copy } = props;
  return (
    <section data-section="tow-calculator" aria-labelledby="tow-calculator-heading" className="bg-white py-[40px] md:py-[56px] lg:py-[72px]">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6 lg:px-[30px]">
        <h2 id="tow-calculator-heading" className="text-center font-rift-demi text-[32px]/[32px] text-ink uppercase lg:text-[48px]/[48px]">
          {copy.heading}
        </h2>
        <p className="mx-auto mt-[16px] max-w-[760px] text-center text-[16px]/[24px] text-foreground">{copy.intro}</p>
        <TowCalculatorTool
          copy={copy}
          trailerTypes={props.trailerTypes}
          variants={props.variants}
          assumptions={props.assumptions}
          specsSource={props.specsSource}
          specsReadOnLabel={formatReadOn(props.specsReadOn)}
        />
      </div>
    </section>
  );
}
