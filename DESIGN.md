---
name: 長輩溝通板
description: A home-visit communication board where every elder answer is a fluorescent market price card held up to be read.
colors:
  ground: "#0b0b0a"
  surface: "#17160f"
  surface-2: "#24231a"
  line: "#3d3b2b"
  ink: "#ffe600"
  ink-soft: "#e6dfa4"
  ink-faint: "#a8a27a"
  on-ink: "#0b0b0a"
  live: "#ff4d5e"
  stock-yellow: "#ffe600"
  stock-pink: "#ff6fae"
  stock-green: "#7cf27c"
  stock-orange: "#ff9f2e"
  stock-white: "#f4f1e4"
  card-ink: "#0b0b0a"
  pain-lime: "#c6f26b"
typography:
  card-display:
    fontFamily: "Huninn, PingFang TC, Noto Sans TC, sans-serif"
    fontWeight: 400
    lineHeight: 1.18
  card-answer:
    fontFamily: "Huninn, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "clamp(52px, 15vw, 100px)"
    fontWeight: 400
    lineHeight: 1.1
  card-title:
    fontFamily: "Huninn, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "clamp(28px, 8vw, 40px)"
    fontWeight: 400
    lineHeight: 1.1
  card-body:
    fontFamily: "Huninn, PingFang TC, Noto Sans TC, sans-serif"
    fontSize: "22px"
    fontWeight: 400
    lineHeight: 1.35
  ui-title:
    fontFamily: "Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.35
  ui-label:
    fontFamily: "Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.4
  ui-meta:
    fontFamily: "Noto Sans TC, PingFang TC, Microsoft JhengHei, sans-serif"
    fontSize: "14px"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  tag: "10px"
  ctl: "12px"
  card: "14px"
  toast: "16px"
  sheet: "20px"
  holdup: "22px"
  pill: "999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "10px"
  lg: "12px"
  gutter: "16px"
  gutter-wide: "24px"
  tap: "56px"
  tabbar: "68px"
components:
  button:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.ctl}"
    padding: "0 18px"
    height: "56px"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    typography: "{typography.ui-label}"
    rounded: "{rounded.ctl}"
    padding: "0 18px"
    height: "56px"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    padding: "0 14px"
    height: "48px"
  button-big:
    typography: "{typography.ui-label}"
    rounded: "{rounded.ctl}"
    height: "64px"
  button-live-on:
    backgroundColor: "{colors.live}"
    textColor: "#ffffff"
    rounded: "{rounded.ctl}"
    height: "64px"
  segment:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.ctl}"
    height: "52px"
  segment-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.ctl}"
    height: "52px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "48px"
  chip-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.pill}"
    padding: "0 16px"
    height: "48px"
  card-need:
    backgroundColor: "{colors.stock-yellow}"
    textColor: "{colors.card-ink}"
    typography: "{typography.card-title}"
    rounded: "{rounded.card}"
    padding: "12px 14px"
    height: "112px"
  card-answer-yes:
    backgroundColor: "{colors.stock-green}"
    textColor: "{colors.card-ink}"
    typography: "{typography.card-answer}"
    rounded: "{rounded.card}"
  card-answer-no:
    backgroundColor: "{colors.stock-pink}"
    textColor: "{colors.card-ink}"
    typography: "{typography.card-answer}"
    rounded: "{rounded.card}"
  card-quick:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "8px 6px"
    height: "76px"
  holdup-card:
    textColor: "{colors.card-ink}"
    typography: "{typography.card-display}"
    rounded: "{rounded.holdup}"
    padding: "20px 20px 16px"
  phrase-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.card-body}"
    rounded: "{rounded.card}"
    padding: "10px 14px 10px 10px"
    height: "72px"
  sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "16px 16px 20px"
  toast:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.on-ink}"
    rounded: "{rounded.toast}"
    padding: "10px 10px 10px 18px"
  tab:
    textColor: "{colors.ink-faint}"
    height: "68px"
  tab-active:
    textColor: "{colors.ink}"
    height: "68px"
---

# Design System: 長輩溝通板

## Overview

**Creative North Star: "The Market Stall Price Card" (菜市場螢光價目牌)**

The app is a black market stall lit with bright-yellow lettering. Every answer the elder can give is a hand-lettered price card on fluorescent stock, written in thick black marker and readable at arm's length. The staff member works the stall's controls, which use the yellow lettering on black. The elder answers by tapping a card. Tapping a card holds it up: it fills the screen in its own colour and is read aloud. Each stock colour carries one meaning everywhere it appears, so colour is part of the vocabulary and not decoration.

The system has two registers. **Stall chrome** (header, tabs, segmented controls, buttons, sheets) is flat, black, outlined in a dim olive line and set in Noto Sans TC 700. **Card stock** (answer cards, need cards, pain faces, held-up cards, phrase tags, the selected body region) is saturated fluorescent colour with black ink, set in Huninn, a rounded hand-lettered face, tilted by under a degree and carrying a slight paper lift. The world rejects the default AAC grid of grey rounded tiles with blue icons.

Density is deliberately low. Every target is at least 48px and most are 56px or larger. Elder-facing cards start at 76px and the yes/no pair runs up to 200px tall. Type on cards never drops below 22px. The build ships three themes: black with yellow (the default and the brand), black with white, and white with black. Card stock stays the same in all three.

**Key Characteristics:**
- Black ground with bright-yellow ink as the pinned brand pairing.
- Fluorescent card stock where each colour has exactly one meaning.
- Huninn for everything the elder reads; Noto Sans TC 700 for staff chrome.
- Cards tilt between -0.5° and 0.45°; chrome never tilts.
- One signature motion: the hold-up lift, an exponential ease-out of 380ms.
- Huge targets (56px base, 64-68px for primary actions) and pinch zoom kept on.

## Colors

A near-black stall, yellow marker lettering, and five fluorescent card stocks with black ink.

### Primary
- **Stall Marker Yellow** (`ink`): All chrome text, icons, the selected segment and chip fill, the primary button fill, the active-tab bar, focus outlines and the toast. On the default theme it sits on near-black at well over AAA contrast. It is the same value as the yellow card stock, so a yellow card reads as "the stall's own colour".

### Secondary: Card Stock
Each stock is a meaning, not a palette slot. Card ink is always `card-ink` (near-black), never white.
- **Fluorescent Yellow** (`stock-yellow`): Every need card (我想要), whatever its subject. The default stock when nothing else is given.
- **Fluorescent Pink** (`stock-pink`): The "不是" answer, the selected region on the body map and its held-up card, the elder's rows in the visit log, and the staff-facing 身體 phrase tag.
- **Fluorescent Green** (`stock-green`): The "是" answer, and the staff-facing 飲食/用藥 phrase tags.
- **Fluorescent Orange** (`stock-orange`): The staff-facing 安撫 phrase tag only.
- **Card White** (`stock-white`): Greetings and neutral quick answers when held up.

### Tertiary: Signal
- **Live Red** (`live`): Recording is on (the dictation button fill and the pulsing live dot) and destructive tools (delete phrase). On the white theme it deepens to #d4142a.
- **Pain Ramp**: the six pain faces walk green, lime (`pain-lime`), yellow, orange, pink, red for scores 0, 2, 4, 6, 8, 10. The lime is used only here.

### Neutral
- **Stall Black** (`ground`): Page ground, the tab bar, the hold-up backdrop, log rows and textareas inside sheets.
- **Counter** (`surface`): Default buttons, phrase rows, the type-in field, sheets.
- **Counter Raised** (`surface-2`): Unselected body-map regions.
- **Olive Rule** (`line`): Every 2px chrome border and divider (header, tab bar, control strips, button and field outlines), unselected switch tracks, scrollbars, and the body-map centre axis.
- **Soft Marker** (`ink-soft`): Secondary chrome text, unselected segments and chips, hints, interim dictation text.
- **Faded Marker** (`ink-faint`): Inactive tabs, placeholders, empty states, timestamps, category names.
- **On Ink** (`on-ink`): Text and icons on a yellow fill.

### Themes
The theme swaps only the stall tokens. Card stock and card ink do not change.

| Token | black-yellow | black-white | white-black |
|---|---|---|---|
| ground | #0b0b0a | #000000 | #ffffff |
| surface | #17160f | #141414 | #f2f1ec |
| surface-2 | #24231a | #222222 | #e4e2d9 |
| line | #3d3b2b | #3c3c3c | #c9c6b8 |
| ink | #ffe600 | #ffffff | #0b0b0a |
| ink-soft | #e6dfa4 | #d8d8d8 | #33322a |
| ink-faint | #a8a27a | #9e9e9e | #5f5d52 |
| on-ink | #0b0b0a | #000000 | #ffffff |
| card edge | none | none | 2px #0b0b0a |

### Named Rules
**The Elder Colour Rule.** On elder-facing cards, colour carries only meanings an elder already knows without learning: green 是, pink-red 不是, and the green-to-red pain ramp. All need cards are one yellow stock, and the icon and word tell them apart. Elders with dementia do not decode colour categories, and cataracts blur pink, green and orange. Category colours are allowed only on staff-facing phrase tags. A new elder-facing card is yellow unless it is a yes/no or a pain level.

**The Black Ink Rule.** Text and icons on card stock are always `card-ink`. Card stock never carries white or yellow lettering.

**The Edge On White Rule.** On a light ground, every card, chip-stock and phrase tag gets a 2px black edge so fluorescent stock does not dissolve into white. On dark grounds the edge is transparent.

## Typography

**Card Font:** Huninn (with PingFang TC, Noto Sans TC)
**UI Font:** Noto Sans TC 700 (with PingFang TC, Microsoft JhengHei)

**Character:** Huninn is the marker on the price card: rounded, even-stroked and friendly, used at weight 400 only. Noto Sans TC at 700 is the stall signage, used for every control and label the staff member reads. The whole page defaults to 700; there is no light or regular UI text.

### Hierarchy
- **Card Display** (Huninn 400, fitted 32-320px, line-height 1.18-1.22): The held-up card and the 說給他看 board. Script fits the text to fill its field, balanced and centred, with strict line breaking.
- **Card Answer** (Huninn 400, clamp(52px, 15vw, 100px); clamp(72px, 11vw, 120px) at 700px and up, line-height 1.1): 是 and 不是 only.
- **Card Title** (Huninn 400, clamp(28px, 8vw, 40px), line-height 1.1): Need cards and pain-face labels (pain labels run clamp(22px, 6.2vw, 32px)); single line, no wrap. Quick-answer cards run clamp(18px, 5vw, 26px), 28px on tablets.
- **Card Body** (Huninn 400, 21-22px, line-height 1.35-1.4): Phrase rows, log entries, the picked body regions.
- **UI Title** (Noto Sans TC 700, 21-24px): The brand name in the header (21px) and sheet titles (22px, 24px for confirmations).
- **UI Label** (Noto Sans TC 700, 16-20px): Buttons (18px; 20px for the big dictation and read-aloud pair), segments and chips (17px), tabs (16px), hints and switch labels (18px).
- **UI Meta** (Noto Sans TC 700, 14-15px): Card tags, category names, timestamps (tabular numerals), board status. 14px is the floor.

### Named Rules
**The Elder Reads Huninn Rule.** Anything the elder is meant to read (cards, the board, held-up text, phrases, log text) is Huninn. Anything only the staff member operates is Noto Sans TC 700.

**The Never Small Rule.** No text below 14px, no card text below 22px, and no Huninn at any weight other than 400.

## Layout

The page is a three-row grid (header, panel, tab bar) locked to `100dvh` with no page scroll. Each panel is a flex column capped at 960px and centred. Only the content region of a panel scrolls; control strips stay pinned at the bottom of their panel above a 2px `line` divider.

- **Gutter:** 16px on phones, 24px from 700px up. That is the only breakpoint.
- **Rhythm:** gaps step 6, 8, 10, 12px. Card grids use 12px, control rows 10px, segments 6px.
- **Tap sizes:** 56px base (`tap`), 48px minimum (chips, the header outline button, phrase tools), 52px segments, 64px for the dictation/read-aloud pair and theme swatches, 68px for the tab bar and hold-up actions.
- **Grids:** yes/no is two equal columns; quick answers three; need cards two on phones and four on tablets; pain faces two then three; the exact pain score row six columns. Primary/secondary pairs use unequal columns (1.3fr/1fr, 1fr/1.4fr, 1fr/1.6fr, 1fr/2fr) so the primary action is always the wider one.
- **Safe areas:** header, tab bar and hold-up pad with `env(safe-area-inset-*)`.
- **Body map:** a 220x420 viewBox figure that fills the remaining height, strictly bilateral around a dashed centre axis, with side hints naming the elder's own left and right.

## Elevation & Depth

Chrome is flat: depth comes from tonal steps (`ground` to `surface` to `surface-2`) and 2px `line` borders. Only card stock and transient layers lift.

### Shadow Vocabulary
- **Card Lift** (`box-shadow: 0 2px 0 rgb(0 0 0 / 0.25), 0 8px 18px -10px rgb(0 0 0 / 0.6)`): Paper thickness plus a soft drop under fluorescent cards. Quick-answer outline cards drop it.
- **Toast Lift** (`box-shadow: 0 10px 30px -8px rgb(0 0 0 / 0.6)`): The undo toast floating over the tab bar.
- **Sheet Scrim** (`::backdrop rgb(0 0 0 / 0.72)`): Behind bottom sheets and dialogs.

### Named Rules
**The Flat Stall Rule.** Buttons, segments, chips, rows and sheets carry no shadow. A shadow means "this is a card someone could hold up" or "this is floating for a moment".

## Shapes

Gently rounded everywhere, with the radius growing with the object: 10px for small tags and the pain-score keys, 12px for controls, 14px for cards and phrase rows, 16px for the toast, 20px for sheets, 22px for the held-up card, and full pills for chips, count badges and switches. Borders are 2px solid for chrome and for card edges on white; 3px for focus outlines and selected theme swatches. Card stock tilts between -0.5° and 0.45° by position (every 2nd and 3rd card changes angle), phrase tags tilt -2°, and the held-up card arrives from -1.6°. Chrome is always square to the screen.

## Components

### Buttons
Stall controls: flat, outlined, heavy lettering.
- **Shape:** 12px radius, 2px border, 56px tall.
- **Default:** `surface` fill, `line` border, `ink` text.
- **Primary:** `ink` fill and border, `on-ink` text. Used once per strip for the forward action (告訴家訪員, 新增常用語, 確定).
- **Outline:** transparent with an `ink` border (結束家訪, send, undo in the toast).
- **Quiet:** no fill, no border; icon-only header and sheet-close buttons.
- **Live:** when dictation is on, the primary button turns `live` red with white text.
- **Press:** scale to 0.97 over 120ms. Disabled is 45% opacity. Focus is a 3px `ink` outline at 3px offset.

### Segmented Control
- **Style:** equal columns, 6px gap, 52px tall, 12px radius, 2px `line` border, `ink-soft` text.
- **Selected:** `ink` fill and border, `on-ink` text. One component serves tabs (response mode), radios (front/back, brush size, speech rate).

### Chips
- **Style:** 48px pill, 2px `line` border, `ink-soft` text, no wrap; the phrase filter scrolls horizontally.
- **Selected:** `ink` fill, `on-ink` text.
- **Stock chip:** category pickers render as stock-coloured pills at 55% opacity; the checked one is full opacity with a 3px `ink` outline.

### Cards (Price Cards)
The signature component.
- **Corner Style:** 14px.
- **Background:** one card stock by meaning; pain faces take their ramp colour.
- **Ink:** `card-ink` Huninn text with a 36px Lucide stroke icon (52px on yes/no) above it; tags at 14px, 72% opacity.
- **Shadow Strategy:** Card Lift.
- **Border:** transparent on dark themes, 2px black on white.
- **Internal Padding:** 12px 14px; minimum height 112px (128px pain faces, up to 200px yes/no).
- **Tilt:** -0.5°, 0.45° or -0.25° by position. Pressing straightens it to 0° and scales to 0.97.
- **Quick answer variant:** transparent with a 2px `ink` border, no tilt, no shadow; it becomes a white card only when held up.

### Held-Up Card
Tapping any card holds it up. A full-screen dialog fills with the card's stock (or with the stall ground for the staff board), shows the speaker (長輩說 / 家訪員說) at 17px and 78% opacity, the icon at 84px, and the message fitted as large as it will go. It arrives with the lift: from 14% lower, 0.9 scale and -1.6° to rest over 380ms on the exponential ease-out. Two 68px actions sit at the bottom on a translucent black wash with a currentColor border: read aloud, and 關閉, a normal tap. Escape also puts it down. The overlay and every card disable text selection and the iOS callout, so a long press on a phone never opens the copy menu.

### Inputs / Fields
- **Style:** 2px `line` border, 12px radius, `surface` fill on the board (`ground` inside sheets), 19-20px text, `ink` caret.
- **Focus:** border turns `ink`; no glow.
- **Switches:** 58x34 pill on a `line` track; checked turns the track `ink` and the knob `on-ink`.

### Navigation
- **Tab bar:** four equal tabs, 68px tall, icon (26px) over a 16px label, on `ground` with a 2px `line` top rule. Inactive tabs are `ink-faint`; the active tab is `ink` with a 44x5px `ink` bar hanging from the top rule.
- **Header:** brand name left, a quiet settings icon and the 結束家訪 outline button right, 2px `line` bottom rule.

### Phrase Row
A 72px `surface` row with a 2px `line` border and 14px radius: a 48px stock-coloured tag (10px radius, tilted -2°) holding the category icon, the phrase in 22px Huninn, and the category name in `ink-faint`. Edit mode adds a right-aligned strip of 48px tools under each row.

### Body Map
Front and back figures of simple ellipses and rounded rects. Unselected regions are `surface-2` with an `ink-faint` stroke; selected regions turn `stock-pink` with a `card-ink` stroke. Every region has an invisible 30px hit pad so a shaky finger still lands.

### Sheets and Toast
Bottom sheets are native dialogs, 560px max, 20px radius, `surface` fill, 2px `line` border, rising 24px over 260ms. The toast is an `ink` pill-ish bar (16px radius) above the tab bar with an outline undo button.

### Elder Profile

The header's left control is the elder picker: a 48px outlined chip with a people icon and the elder's short name, truncated with an ellipsis. With no elder chosen it reads 選擇長輩 in `ink-soft` on a `line` border; once an elder is active the text and border turn `ink`. The profile note sits at the top of the board as one 16px `ink-soft` line. The picker sheet lists elders as 72px rows in Huninn at 24px, with a one-line summary in `ink-faint` and a separate edit button. The editor uses full-width condition rows: a 32px check box plus the condition, and its effect on screen in `ink-faint` underneath, so staff see what a tick will change before they tick it. Conditions only set defaults; the fine-tuning controls below them stay editable. A profile changes layout through two body classes: `elder-big` (150px cards, 18px gaps) and `elder-simple` (hides the 0–10 exact-score row). It never adds new colours.

## Do's and Don'ts

### Do:
- **Do** keep elder-facing cards yellow; reserve green for 是, pink for 不是 and the selected body region, and the ramp for pain.
- **Do** set everything the elder reads in Huninn 400 and every staff control in Noto Sans TC 700.
- **Do** keep every target at 48px or more, with 56px as the default and 64-68px for primary and elder-facing actions.
- **Do** tilt card stock between -0.5° and 0.45° and keep chrome square.
- **Do** give fluorescent stock a 2px black edge on the white theme.
- **Do** use the hold-up lift (380ms, cubic-bezier(0.16, 1, 0.3, 1)) as the one expressive motion, and drop every duration to 0ms under reduced motion.
- **Do** require a long press (900ms) or a confirmation to dismiss or clear anything, with undo where possible.
- **Do** name body-map sides from the elder's point of view.

### Don't:
- **Don't** use grey tiles with blue icons, or any AAC-board default palette.
- **Don't** put white or yellow lettering on card stock.
- **Don't** use a stock colour just to vary a grid.
- **Don't** add shadows to chrome (buttons, segments, rows, sheets).
- **Don't** tilt anything past 1° at rest except the small phrase tag.
- **Don't** set text below 14px or card text below 22px.
- **Don't** disable pinch zoom.
