# A hand-written JPEG size parser silently skipped files (2026-11-26, assets)

- **What happened:** my first SOF-marker walker printed dimensions for only 4 of the 6 carousel images and gave no error for the 2 football-australia files, which start with an EXIF APP1 segment.
- **Why it matters:** `next/image` width/height must be the real values. A silent gap invites guessing.
- **Do this instead:** count the outputs against the inputs. Fall back to scanning for `FF C0/C1/C2`. Never copy dimensions from a "sibling" asset without checking.
