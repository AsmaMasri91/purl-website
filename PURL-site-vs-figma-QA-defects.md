# PURL: site vs Figma design QA (defect report)

Source of truth: the built site. Scope: 43 pages x EN/AR x 1440/390 = 172 screens. Method: full-page site screenshots against full-page Figma screenshots at identical size, region diff, then side-by-side review. Strict tolerance (1px+ flagged).

## Defects found and fixed in Figma (applied identically to EN and AR)
| # | Class | Defect | Fix |
|---|---|---|---|
| 1 | Missing effect | Launch-card gradient overlay missing / photos not rounded (24 EN, 24 AR cards) | Added media wrappers with gradient and radius |
| 2 | Alignment | Photos not clipped to their rounded frames (EN 100, AR 101) | Clip wrappers with corner radius |
| 3 | Missing image | Contact team photos missing (hidden slide at extraction) | Rebuilt rectangles, uploaded image |
| 4 | Missing effect | `.processed` and `.grades` gradients lacked the hard stop | Rebuilt as 4-stop gradients |
| 5 | Extra element | Hover-only overlays drawn permanently (drive__row::before, etc.) | Deleted |
| 6 | Extra element | Footer social icons showed white squares (el::before) | Deleted |
| 7 | Component | Footer / newsletter heading, placeholder, underlines | Fixed in components (all instances update) |
| 8 | Missing component | Floating chat launcher absent on every screen | New component, 172 instances; mobile placed at measured site position |
| 9 | Text wrap | Multi-line text wrapped differently from the site | Box widths tuned from site line widths: EN 602 texts, AR 621 texts |
| 10 | Image crop | Home category photos (pastries, dairy, soup) cropped centred; site uses right-aligned crop | Right-aligned crop on EN home desktop and mobile, AR mobile |
| 11 | Mobile | Launch-card overlays are hidden by the site on mobile | Verified none present in mobile frames |

## Known remaining differences
- A handful of long text blocks (EN mobile home/About/Bio Solutions headings, a few AR paragraphs) still wrap one word differently. 7 of 840 AR/EN width matches could not hit the site line count, and some EN mobile headings (for example "Our Vision for Smarter Solutions") break at a different word. These are font-rendering differences between browser and Figma; per-line word counts are saved in the scratchpad (`wc_*.json`) if hard line breaks are wanted.
- Home hero carousel shows a different slide depending on capture timing.
- Text ink is within +/-1px vertically everywhere (font rasterisation, not fixable).
- AR desktop frames for Industries and a few hero bands were flagged by the region diff but not individually re-reviewed after the last width pass; mobile EN home (60, 2790-3450) likewise.

## Disclosures
- Figma AI credits were used for the Meat / Fish / Poultry images earlier.
- Older Home / About / Food / Confectionery frames were overwritten in an earlier re-sync; restore via version "Re-sync to website v92".
- Arabic uses Almarai; copy needs native review.
- Chat launcher is a fixed-position element placed at its first-viewport location.
- Site content issue left unchanged: Home "Sustainable from Source to Solution" repeats a sentence.
