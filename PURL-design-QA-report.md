# PURL website: design QA report

Build tested: v78 (live artifact), English plus an Arabic overflow and translation pass.
Date: 10 Dec 2026. Scope: all 39 pages.

## How it was tested
| Check | Method | Coverage |
|---|---|---|
| Links and anchors | Script read every `<a>` on all 39 pages and resolved each target and `#anchor` | All pages |
| CTA label vs destination | Script listed every button and text link with its target | All pages |
| Typography | Computed font size, weight and line height of every heading, paragraph and list item in a real browser | All pages at 1440 and 390 wide; headings also at 1024 and 768 |
| Buttons | Measured height, padding and font of every button | All pages at 1440 and 390 |
| Spacing | Measured padding and margin of each page section | 14 representative pages at 1440 and 390 |
| Layout | Checked horizontal overflow, broken images, missing alt text, hero text overlaps, tap-target size | All pages |
| Content | Script scanned page text for placeholders, repeated sentences, spacing and punctuation errors | All pages |
| Arabic | Checked overflow and untranslated text on 10 pages at 1440 and 390 | Sample only |

Not covered: a manual look at every section of every page. Scroll-reveal animations hid some content from screenshots, so visual review was limited to the hero areas plus the numeric checks above. Figma is still at v66 and was not compared.

## What passed
- No broken internal links, and no missing anchors (all 39 pages).
- All 197 buttons are 48px tall, with 32px side padding and 16px regular text. The exception is the Contact form's "Send", which is 47px.
- No horizontal overflow at 1440, 1024, 768 or 390 wide, in English or Arabic.
- No broken images, and every image has an alt attribute.
- No overlaps between breadcrumbs, hero heading, intro text and hero buttons at any tested width.
- Heading scale is consistent on 35 pages: H1 62px / 500 weight (34px on phone), H2 48px (30px on phone), H3 32px (24px / 20px), H4 24px.
- Section spacing is consistent: 96px between sections on desktop and 56px on phone.
- Arabic: 0 missing strings. The only English left on Arabic pages is the product grade codes (Pearl NI, CA, CL).

## Findings

Severity: **High** means fix before the client review, **Med** is a visible inconsistency, **Low** is polish.

### A. Button and link behaviour
| # | Sev | Finding | Where | Suggested fix |
|---|---|---|---|---|
| A1 | High | The Facebook, Instagram and LinkedIn icons link to `#`, so they go nowhere | Footer on all 39 pages, plus the 3 home hero banners | Add the real profile URLs, or hide the icons until they exist |
| A2 | High | Hero buttons follow no single pattern. Food inner pages: "Contact Our Team" is the only (primary) button. Industries sub pages (3) and Bio sub pages (3): only a grey "All Industries" or "All Bio Solutions" button. Sustainability: only a grey "Contact Our Team". Main pages: a primary button plus a grey "Contact Our Team". About: none | Industries and Bio sub pages, Sustainability, About | Pick one rule. Suggest "Contact Our Team" as the primary button on every inner page, as already done for Food Ingredients |
| A3 | Med | On Bio sub pages the three "Learn More" cards (Pearl NI, CA and CL) all go to the same place, `bio-solutions.html#grades` | Paper & Board, Corrugated Board, Surface & Wet-End | Link each card to its own section, or turn them into plain cards |
| A4 | Med | Many different destinations share one label: "Explore More" has 7, "Learn More" has 9. Labels also vary for the same job: "Explore Ingredients", "Explore ingredients" (lowercase), "Explore More Ingredients", "View Portfolio", "View Industries", "All Ingredients" | Site-wide | Agree one label per job. This is the "standardise CTA wording" item you set aside earlier |
| A5 | Med | Three different wordings for "contact us": "Contact Us Now" (header, 2), "Contact Our Team" (31), "Get in Touch" (29, the banners above the footer) | Site-wide | Use one wording |
| A6 | Low | "Get Direction" should be "Get Directions" | Contact page, 2 buttons | Edit the text |
| A7 | Low | The hidden text read by screen readers on news cards comes out as "Read More : Title", with a stray colon | News cards | Use "Read More about Title" |

### B. Typography
| # | Sev | Finding | Where | Suggested fix |
|---|---|---|---|---|
| B1 | Med | Body text uses about 12 different size/weight combinations (14, 15, 16, 17, 18, 20, 21, 22, 24 and 30px, in Light and Regular, mixing Inter and Onest). The same kind of paragraph differs from page to page. Example: Industries and Bio Solutions use 18/25 Light, Contact uses 18/25 Regular, Starches uses Onest where others use Inter | Body copy across the site | Define 3 body styles (lead 20/28, body 16/24, small 14/20), then apply them and set one family and weight |
| B2 | Med | Sub-headings on utility pages don't fit the scale. Contact and Search use 24px (20px on phone) and Terms and Privacy use 32px (24px on phone), but all are marked as H2, which is 48px elsewhere | Contact, Search, Terms, Privacy | Map them to the H3 or H4 levels, or change the heading tag |
| B3 | Low | The home news ticker uses Roboto 18px, a third font family | Home | Keep if it matches the design, otherwise move to Inter or Onest |
| B4 | Low | Decorative divider lines scale slightly (for example 1300px artwork drawn at 1296px) | Intro and Industries rules | Fine as is, or re-export at the exact width |

### C. UI consistency and spacing
| # | Sev | Finding | Where | Suggested fix |
|---|---|---|---|---|
| C1 | Med | The hero intro text has three widths and positions: 448px (About, Food Ingredients), 487px (most pages) and 580px (Dairy, Sauces, Soups) | Hero banners | Use one width, 487px |
| C2 | Med | Small tap targets on phone: breadcrumb links 20px tall, home news ticker links 18px, hero pillar links 34px, About accordion headings 28px (target is 44px) | Phone | Add vertical padding to reach 44px |
| C3 | Low | Contact "Send" is 47px tall, every other button is 48px | Contact form | Make it 48px |
| C4 | Low | Food pages: the "Industries" section has 56px padding above and 96px below on desktop, and 24px above and none below on phone. Other sections use 96/96 and 56/56 | Food Ingredients and Starches | Check against the design |

### D. Content mismatches
| # | Sev | Finding | Where | Suggested fix |
|---|---|---|---|---|
| D1 | High | The home Sustainability banner text repeats the same sentence twice, once with a long dash and once with a hyphen | Home, Sustainability banner | Keep one copy |
| D2 | Med | Missing long dash (em dash): "sectors-helping" and "ingredients-balancing" | Home and About, "Who We Are" text | Replace with an em dash |
| D3 | High | The footer shows placeholder contact details, "T: +XX XXXXXXXX" and info@purl.com, plus "© 2025" while the date is 2026 | Footer on all pages | Real number and email, and update the year |
| D4 | High | Terms and Privacy are placeholder sections ("[Approved text to be added…]", "[date to be confirmed]"). Careers says no roles have been supplied | Terms, Privacy, Careers | Needs approved copy |
| D5 | Med | Bracketed "[To be confirmed]" items and the yellow "Draft content" notice remain on 28 pages | Product, category, Bio and News pages | Replace with approved copy, then remove the notice |
| D6 | Med | Footer labels differ from the menu: the footer says "Ingredients" and "Solutions", the menu says "Food Ingredients" and "Bio Solutions" | Footer | Use the same names |
| D7 | Med | Hero eyebrows are inconsistent. Food Ingredients says "Our Ingredients", Industries sub pages say "Industries", Bio Solutions repeats its own title ("Bio Solutions" above "Bio Solutions for Paper & Corrugation") | Hero banners | Use one rule, for example the parent section name or a short category label |
| D8 | Med | Sub page titles are one bare word ("Dairy", "Sauces", "Soups", "Bakery") while others are descriptive ("Ingredients for Dairy & Ice Cream") | Food sub pages | Make them descriptive, or confirm that short is intended |
| D9 | Low | Some paragraphs appear twice in the page source: Home (3), Industries (1), Food Ingredients (1). They are probably desktop/phone copies | Home, Industries, Food Ingredients | Confirm it is intended |

## Suggested order of fixes
1. **Before the client review:** A1, A2, D1, D3, D4. These are visible or broken.
2. **Design consistency pass:** B1, B2, C1, C2, A4, A5, D6, D7, D8.
3. **Polish:** A3, A6, A7, B3, B4, C3, C4, D2, D5, D9.

## Open decisions for you
1. Which hero button rule do you want for inner pages (A2)?
2. Do you have real social profile URLs, phone number and email for A1 and D3?
3. Should the body text styles in B1 be rolled out site-wide, since that touches every page?
4. Figma is at v66, so it needs syncing after the fixes. Say if you want me to do that.
