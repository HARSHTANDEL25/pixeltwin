import { Fragment, type ReactNode } from "react";

const NBSP = "\u00A0";
const WORD_JOINER = "\u2060";

/**
 * Plain text → inline nodes, keeping editor-marked runs on one line.
 *
 * The reference wraps some phrases in `span.text-nowrap` ("I-Venture", "MU-X LS-T").
 * Content marks those runs with U+00A0 (no-break space, between words) or U+2060
 * (word joiner, inside a hyphenated word). The text is split on ASCII spaces, and any
 * token containing either marker is rendered in a `whitespace-nowrap` span with
 * U+2060 stripped. Everything else stays plain text, so the browser's own line
 * breaking (including after hyphens) is untouched. This is measured: it reproduces
 * the reference's line layout for card-pair titles and news excerpts at 390/768/1440.
 */
export function renderNowrap(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let plain: string[] = [];

  const flushPlain = () => {
    if (plain.length) nodes.push(plain.join(" "));
    plain = [];
  };

  text.split(" ").forEach((token, i, tokens) => {
    const isLast = i === tokens.length - 1;
    // A no-break space only at the very end of a token joins nothing (the reference renders
    // "that.&nbsp;" as plain text), so it is not a no-break run.
    const marked = /[\u2060]|\u00A0(?!$)/.test(token);
    if (marked) {
      // A trailing space belongs outside the span, like the reference markup.
      flushPlain();
      nodes.push(
        <Fragment key={i}>
          <span className="whitespace-nowrap">{token.replaceAll(WORD_JOINER, "")}</span>
          {isLast ? null : " "}
        </Fragment>,
      );
    } else {
      plain.push(token);
      if (!isLast && tokens[i + 1] !== undefined && /[\u2060]|\u00A0(?!$)/.test(tokens[i + 1])) {
        // The next token is a span: close this run with its separating space.
        flushPlain();
        nodes.push(" ");
      }
    }
  });
  flushPlain();
  return nodes;
}
