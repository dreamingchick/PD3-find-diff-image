# Player accessibility verification

This increment improves the local player. It is not a claim of complete WCAG conformance or a completed assistive-technology audit.

- Lobby page changes move focus to the new primary heading. Initial loading does not steal focus. Starting/restarting a game focuses its title; clear/timeout focuses the result region. Returning home, including browser Back, focuses the same stage card. Pause dialogs retain native focus trapping and Escape return.
- A separate atomic polite live region changes found/wrong counts even for repeated identical feedback. It does not announce the timer every second. Image-load errors use an alert with keyboard recovery; gameplay storage failures also have an alert.
- Mode selection, hint exchange and result actions have at least 44 CSS-pixel targets. Selected small lobby text uses stronger contrast; tests check the selected normal-text pairs at 4.5:1. Light and dark player surfaces use different focus outlines. This is not a whole-site contrast audit.
- Reduced-motion preference also disables thumbnail zoom/transition, in addition to the existing static hint spotlight.

Sixteen focused browser cases cover four viewports: desktop, high-DPR portrait, small portrait and landscape. They exercise actual keyboard focus transitions, menu Escape, repeated feedback, result navigation, image retry, target geometry, selected color contrast and reduced motion. Synthetic result screenshots were reviewed.

Remaining verification: VoiceOver/TalkBack/desktop screen-reader speech behavior, text scaling and full contrast/authoring-interface audit. Existing visual puzzle mechanics still require visual comparison. No server-ranking trust or public-release approval is provided by these checks.

The user confirmed the prior background pause increment on a physical phone (lock/unlock) before this increment. That device acceptance is retained; it does not verify screen-reader behavior.

The play menu trigger identifies its dialog and expanded state. Private answer-input checks wait for the committed closed state after Escape before interacting with the canvas.

## Reading size increment

Settings offers device-local 100%, 150% and 200% reading sizes. The percentage multiplies the browser's default root font size; the default leaves the root font-size unset. Player and shared stylesheet font sizes now use rem with unchanged default pixel equivalents. The setting is separate from progress backups, coins, hints, badges and daily claims. Other tabs synchronize it through storage events. Malformed values fall back to 100%; denied reads/writes do not prevent current-page use and show an unsaved-setting message.

A single hidden one-rem meter and ResizeObserver detect a computed root font of at least 20 CSS pixels. At that size, game controls return to ordinary page flow, long labels wrap, and pictures retain square proportions. Portrait pictures remain stacked; landscape pictures remain side by side. Twenty-pixel touch gutters beside the canvases allow page scrolling while canvas gestures still zoom/pan and judge answers. Default-size landscape rails remain unchanged. Lobby grids, wallet/actions, dialogs and result cards reflow; tutorial dialogs remain scrollable.

Sixteen new browser cases test four viewports: saved and cross-tab sizes, exact text doubling, unchanged IndexedDB progress/daily snapshots, root-font resize detection, native gutter touch scrolling, zoomed answer input, menu/result reachability, tutorial overflow and malformed/denied storage. Synthetic small portrait and landscape result screenshots reviewed. This verifies app sizing and a simulated root-font change, not every OS/browser text preference or physical pinch-zoom combination. Actual screen-reader behavior, full text-spacing/400% zoom and whole-site accessibility review remain pending.

## Text spacing and compact viewport increment

The existing reading-layout detector now uses one content-sized, hidden text probe instead of a fixed-width rem meter. It observes computed font/line/letter/word spacing and switches to ordinary page flow for widened text. A window resize listener also enables that flow for viewports at most 600 CSS pixels wide and 320 high. Both observer and listener are cleaned up. Removing the override or enlarging the viewport restores the ordinary default layout; the saved reading percentage is unchanged.

Twelve new focused browser cases exercise universal user stylesheet overrides (line height 1.5, paragraph-bottom margin 2em, letter spacing .12em, word spacing .16em), including a combination with the app's 200% reading size. They cover all lobby pages, uncut play headings, native pause dialogs, tutorial overflow and complete sample results. A 320x256 CSS-pixel viewport is tested as a 400%-equivalent viewport from a 1280x1024 reference. This is viewport equivalence, not a claim that browser toolbar zoom or every browser/extension was operated. Initial tests demonstrated that spacing/compact viewport did not enable reflow; all twelve pass after the detector change.

Sources: [W3C text spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) and [W3C reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html). The selected checks do not establish full WCAG conformance. Script/selector-specific overrides that do not affect the text probe, physical browser/OS zoom combinations, actual screen-reader speech and whole-site authoring accessibility remain manual audit items.

## Studio editing recovery

Coordinate-based region creation offers a keyboard alternative to dragging, with focus placed on X and existing numeric width/height controls. Undo/redo buttons have 44px minimum height, explicit shortcuts and disabled boundary states. Native text-field undo is preserved; modal controls are excluded. Twelve new real browser cases across four viewports verify coordinate focus, text-field shortcut isolation, geometry/image equality after undo, invalidated QA, autosave/reload and workspace/image reset. Physical screen-reader acceptance remains on the final user checklist.

## App font-size control removed

The user reported clipped stage art at the app's enlarged size and requested removal. Settings no longer offers 100/150/200% controls; the app never writes root font size or listens for size storage events. The obsolete pd3-reading-size-v1 value is removed when possible and always ignored, including when storage cleanup is denied. Browser/user font enlargement, text spacing and compact-viewport layout observation remain, independent of any app setting. Current tests replace obsolete preference checks with migration, unaffected progress, blocked cleanup, canvas containment and externally enlarged play. Earlier sections are historical implementation notes.
