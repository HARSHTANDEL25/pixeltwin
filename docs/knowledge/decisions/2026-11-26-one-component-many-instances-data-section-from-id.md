# One component, many instances: `data-section` comes from the entry id (2026-11-26)

- **Decision:** components rendered more than once (`SectionHeading` ×3, `CardPair` ×3) set `data-section={id.replace(/^section-/, "")}`.
- **Why:** QA targets each instance separately (`[data-section=card-pair-finance]`), and only content tells the instances apart.
