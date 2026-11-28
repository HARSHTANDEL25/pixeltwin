import { Fragment, type ReactNode } from "react";

/** "{used}kg of {limit}kg" + { used: "2,500", limit: "3,500" } → "2,500kg of 3,500kg". Unknown keys stay as-is. */
export function fillTemplate(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

/** Like fillTemplate, but values can be React nodes (e.g. a link inside a sentence). */
export function renderTemplate(template: string, vars: Record<string, ReactNode>): ReactNode[] {
  return template.split(/(\{\w+\})/g).map((part, i) => {
    const key = part.match(/^\{(\w+)\}$/)?.[1];
    return <Fragment key={i}>{key && key in vars ? vars[key] : part}</Fragment>;
  });
}
