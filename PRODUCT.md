# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Astro (user's choice), static output. Deploy target undecided; local build first, base path kept configurable so GitHub Pages or a VPS both work later.

## Users

- **Home-care visit staff (長照家訪員)**: operate the device during a home visit, talking to the elder, choosing phrases and recording what the elder answers.
- **Elders and people with disabilities**: read the screen and answer through it. This group includes people with hearing loss, low vision or no sight, aphasia, a tracheostomy or other speech impairment, hand tremor or limited mobility, and dementia or cognitive decline.

## Product Purpose

Make two-way communication possible during a home visit when speech or hearing breaks down. The staff member speaks and the words appear in very large type, or are read aloud. The elder answers by tapping yes or no, a pain level, a body region or a need card. Success means the visit gets clear answers without handwriting, and nothing about the patient is left on the device afterwards.

## Positioning

It is an enhanced version of an earlier one-way 「長輩溝通大字板」 (https://sheon930925-art.github.io/-/). That version only let staff show text to the elder. This version adds a channel back from the elder (AAC-style responses) and runs offline on whatever device the staff member carries.

## Operating Context

- Used in the elder's home, in variable lighting, often with a weak or missing network.
- The device is the staff member's phone or the agency's tablet, held up toward the elder or laid flat between them.
- One device is used across many patients, so patient content must be cleared at the end of each visit.

## Capabilities and Constraints

Confirmed for v1:
- A bottom tab bar with four tabs: 說給他看 (speak/show), 長輩回應 (elder responds), 手寫 (handwriting), 常用語 (phrases).
- Continuous dictation (zh-TW Web Speech API) that keeps a transcript history, plus text-to-speech read-aloud at adjustable speed.
- The elder-response area: big yes/no buttons, a 0–10 pain scale, a body map for marking where it hurts, and need cards (water, food, toilet, and so on).
- Error-tolerant interaction: fullscreen is exited by a long press, clearing asks for confirmation and can be undone, and every target is at least 48px.
- An offline PWA, and an 「結束家訪」 button that clears all patient content in one step.
- Phrases are grouped into categories with icons, and the built-in phrases can be edited, deleted or reordered.
- High-contrast themes: black with yellow (the default), black with white, and white with black.

Undecided: Taiwanese or Hakka speech recognition (the Web Speech API is Mandarin only), and the deploy host.

## Brand Commitments

- Name: 長輩溝通板
- The default theme is black with bright yellow, carried over from the original site at the user's choice.

## Evidence on Hand

The original site's source and its 9 default phrases. There is no real patient data, testimonials or usage statistics, and none should be invented.

## Product Principles

1. The elder must always have a way to answer, not just a way to receive.
2. One wrong tap must never lose content or end a mode.
3. It must work offline and leave nothing behind after the visit.
4. Words come with icons or speech so they work for low literacy, low vision and dementia.

## Accessibility & Inclusion

Target WCAG 2.2 AA at minimum, with AAA contrast for the default theme. Pinch zoom must stay enabled. Touch targets are at least 48px, and larger for elder-facing controls. Screen readers must be supported (labelled controls and tab state). Reduced motion must be respected.
