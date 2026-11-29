---
version: 1
slug: "src-pages-index-astro"
primary_target: "src/pages/index.astro"
related_targets: []
---

# 長輩溝通板 — main app surface

Scope: the single-page app (src/pages/index.astro), mode **Operate**. Two users share one device: the home-care staff member operates it, and the elder reads it and taps answers.
Task: show speech or text in huge type, read it aloud, collect the elder's answers (yes/no, pain 0–10, body map, need cards), and clear everything at the end of the visit.
Constraints: offline PWA, pinch zoom kept on, targets of 48px or more (elder-facing ones larger), black/yellow default plus two other themes.

## Direction contract

THESIS: Every elder answer is a market price card held up for the other person to read: thick marker lettering on fluorescent stock, readable at arm's length. It refuses the default AAC grid of grey rounded tiles with blue icons.

OWN-WORLD: The stall is black (#0B0B0A) and the main text is bright yellow (#FFE600), which is pinned. Fluorescent card stock carries the meaning: yellow for needs, pink for the body, green for food, orange for comfort. Yes is green and no is pink. Card type is Huninn, a rounded hand-lettered face; UI type is Noto Sans TC 700/900. Cards sit tilted by under one degree and have thick black ink icons.

STORY: The staff member speaks and the line appears huge. The elder taps a card. The card is held up full-screen and spoken aloud, and it is logged with its time. At the end, 結束家訪 wipes it all.

FIRST VIEWPORT: A header with the name and 結束家訪. Under it, the 長輩回應 tab: a segmented control (是不是/痛不痛/哪裡痛/我想要), two big yes/no cards, then a two-column grid of need cards. The bottom tab bar has four tabs, the active one marked by a yellow bar.

FORM: 菜市場螢光價目牌, candidate 7 of my ordered list; seed:393f22906853419e. Raises: the body map is strictly bilateral and labelled with the elder's own left and right; fullscreen shows one message owning the field; the cards sit on one fixed border and grid system; transcript rows keep fixed positions. Signature interaction: tapping a card holds it up. It fills the screen in its fluorescent colour and is spoken aloud, and a long press puts it down. Motion is a single lift with exponential ease-out, and instant under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
