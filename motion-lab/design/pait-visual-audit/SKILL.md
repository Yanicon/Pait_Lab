---
name: pait-visual-audit
description: Detect and fix visual regressions across the existing PAIT Lab course and winter games. Use for an Astryx UI change or a user-reported design inconsistency.
---

# Visual audit of PAIT Lab

Read `DESIGN-SYSTEM.md` first. Work from the user's latest preview branch and record its baseline commit. Keep production and local profiles untouched. The UI UX Pro Max reference maintains guidance for focus, targets, reflow, empty states and reduced motion; the existing Astryx theme decides actual styling. Only apply a recommendation where confirmed in the browser.

Split independent surfaces: entry/home/profile; lesson shell and all 30 demos/homework; town/Santa/menu; three game flows; independent design QA. Share token semantics and component ownership before editing to avoid creating rival styling layers. Ask a second reviewer to test the integrated result rather than five isolated changes.

- Capture before and after at the same route, state, and viewport (320, 390, 768, 1440 CSS px plus a short landscape game screen). Include browser zoom or text growth for cramped cases.
- Exercise ordinary user paths before deep links. Check keyboard focus, disabled/selected states, loading/results, 24-character profile names, completion, home/back, refresh, long text, and touch targets. On game screens, verify that HUDs don't cover the field or action buttons; keep the outer screen scroll-free.
- Compare computed background, border, radii, padding and hit boxes from the rendered page, not just selectors. Look for leftovers through page states and responsive media queries. Remove redundant rules, not just override them.
- Audit all 30 lessons' interface chrome; do not homogenize distinct demonstration artwork. Preserve motion timings and playable mechanics. Check Santa's interactions and progress persistence with disposable test profiles.
- Document changed surfaces and verified widths, check a clean production build and Astryx doctor, and report untested browsers/hardware plainly. Only link the user to a verified review branch; don't imply deployment.

Primary references: [Astryx styling](https://astryx.atmeta.com/docs/styling-overview), [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill).
