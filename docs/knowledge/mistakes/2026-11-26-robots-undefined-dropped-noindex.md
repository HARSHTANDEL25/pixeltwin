# `robots: undefined` in page metadata dropped the site-wide noindex (2026-11-26, metadata)

- **What happened:** layout.tsx sets `robots: { index: false }`, but the live page had no `<meta name="robots">`. page.tsx's `generateMetadata` returned `robots: page.seo.noIndex ? {...} : undefined`, and Next.js treats an explicitly present `undefined` key as an override.
- **Do this instead:** spread optional metadata keys only when set: `...(cond ? { robots: … } : {})`. Verify on the deployed HTML with curl, not just in code.
