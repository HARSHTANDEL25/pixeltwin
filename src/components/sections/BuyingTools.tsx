import type { BuyingToolsEntry } from "@/types/sections";
import { BuyingToolsBar } from "./BuyingToolsBar";
import { BuyingToolsPanel } from "./BuyingToolsPanel";

/** `sectionBuyingTools` has two presentations, picked by the `variant` enum. */
export function BuyingTools(props: BuyingToolsEntry) {
  return props.variant === "panel" ? <BuyingToolsPanel {...props} /> : <BuyingToolsBar {...props} />;
}
