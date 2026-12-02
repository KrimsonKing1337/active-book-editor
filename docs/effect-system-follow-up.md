# Effects system acceptance and follow-up

The authored model, structure changes, catalog, Builder and Reader share
effect UUIDs and page membership. The catalog belongs to Editor. Builder
projects memberships into runtime positions and passes registrations to the
specialized controllers. The stand uses those controllers in Editor mode
and registers one authored effect against the current canvas position.

The product concept leaves the placement and technical implementation of
the test page open. The implementation uses the existing canvas and real
navigation position while temporarily detaching the TipTap content host.
The sample is shared, static and excluded from authoring and build data.
The catalog and effect settings continue in the same floating window.
Editor mode retains its technical visual playback, including built-in video.
Author autoplay remains a Reader behavior.

## Built Reader preview

Available from the Editor dev server. Build the saved snapshot with
**Собрать книгу**, then use **Открыть собранную книгу** to open Reader in a new
tab. [Workflow and limitations](multipage-books.md#opening-a-built-book-from-editor).

## Physical hardware acceptance

Automated tests cover device ownership, stale requests, stop signals and
transport selection with test doubles. The browser suite also verifies the
editor's visual feedback. Use supported physical devices to check the
following platform behavior.

- On a Native host that advertises vibration and flashlight support, open
  each effect's stand, start it by hand and leave during a pulse. Confirm
  that the animation and that specific pulse both stop. Start another
  preview immediately and check that completion of the old pulse leaves
  the new one running.
- On a supported mobile browser, exercise the same manual controls. For
  flashlight, use both granted and denied camera permission. Check that
  revoking permission or leaving during a pending prompt produces the
  expected cleanup and feedback.
- In the built book, check a manual command and each automatic mode on a
  real affected page. Check continuity between two adjacent active pages,
  then exit the range. On a device using audio, confirm that manual audio
  stops on stand exit and that a reopened stand waits for a new command.

## Refactoring backlog

Priorities reflect correctness exposure and dependencies. Medium complexity
means a localized change with a focused verification suite. High complexity
means coordinated work across several owners or contracts.

| Priority and type | Files or responsibility | Problem and impact | Direction | Complexity and dependencies | Regression coverage |
| --- | --- | --- | --- | --- | --- |
| High · correctness | `useBookPages.ts`, `effectCatalog.ts`, `usePageEffectsState.ts` | Author text capture, page selection, revision publication and two effects access contracts share mutable references. A future writer could skip the session or latest-revision check. | Separate snapshot/publication from the navigation adapter and document the intended scope of each access contract. Evaluate consolidation once the callers are mapped. | High. Establish snapshot semantics and command boundaries first. | Snapshot integrity, concurrent edits, stale writes and project replacement. |
| High · correctness | `context/drafts.ts`, `visualEffects/draftToVisual.ts`, `visualToDraft.ts` | Form projections pass through `AuthoredEffect`, `EditableEffect`, `EffectEdit`, `EditorEffectDraft` and `VisualDraft`. Each conversion can lose metadata or renderer parameters. | Keep authoritative parameters at the authored boundary and migrate specialized forms to explicitly typed field updates. | High. Depends on snapshot semantics and an inventory of builtin and TGZ fields. | Round trips for all visual kinds, arbitrary TGZ parameters, duplication, moves and cross-page edits. |
| High · correctness | `EffectsModal/hooks.ts`, `BackgroundSettings`, `AudioSettings`, `MediaSource`, `AudioInstances`, `project/assets` | Acquisition, operation lifetime, indicator lifecycle and cleanup belong to several callers. Storage imports can outlive a form. | Factor only the common ownership and cancellation boundary, with separate policy for intentional project asset persistence. | High. Depends on documented resource ownership and field-update boundaries. | StrictMode, overlapping requests, loading cancellation, same-UUID reopening, object URL disposal and session changes. |
| High · correctness | `packages/book-builder/src/visualEffects/validation.ts` and builtin visual options | Builtin parameter checks are less complete than the shared placement and lifetime checks. A malformed item can reach a renderer. | Write definition-specific validators for builtin options, retaining opaque serializable parameters for TGZ definitions. | Medium. Agree on valid legacy options and renderer defaults first. | Invalid nested fields, limits, valid drafts and unchanged custom parameters. |
| Medium · correctness | `PageEffects.tsx` and creation definitions in `EffectsModal` | Creation currently casts a string subtype into a category-specific union. A new menu item can compile with the wrong constructor. | Use a discriminated creation descriptor inferred from shared category definitions. | Medium. Coordinate with the form projection change where the types overlap. | Every menu choice reaches its constructor, starting page and folder. |
| Medium · correctness | `PageEffects.tsx`, `useStylePreviews.ts`, `useAutosave.ts`, `useProjectActions.ts` | Several entry points flush or persist drafts. Their failure and retry behavior can diverge. | Define the flush and save boundaries separately, then use the same result and error model where callers need the same guarantees. | High. Depends on snapshot and publication semantics. | Save failure, stale completion, style updates followed by navigation, and build during editing. |
| Medium · maintainability | `PageEffects.tsx`, `EffectsModal.tsx` | Selection, navigation, commands, style saves and window rendering are coupled; unrelated updates can accidentally remount settings. | Separate selection/activation and command orchestration from the floating window. Keep stable component types and test render boundaries. | Medium. Use the same owners established for asynchrony and draft changes. | Catalogue context, unfinished input, form identity, keyboard access and media loading. |
| Medium · maintainability | `EffectsBrowser.tsx` | The view combines search controls, folder commands and row rendering. Adding actions risks inconsistent behavior across rows. | Extract independent folder and effect row behavior only when their action contracts stabilize. | Medium. Can proceed after UI action requirements are clear. | Search with combined filters, duplicate names, keyboard navigation and retained state. |
| Medium · correctness | `VisualBookPreview`, `StoryRoot`, visual controller registration hooks | Switching representation relies on ownership cleanup order in React layout effects and on Core deriving placement from an existing page position. Future hosts could reintroduce duplicate registrations. | Document the owner boundary as an integration contract. Share lifecycle fixtures before considering a host API. | Medium. Depends on agreement about future preview and editor hosts. | Same-UUID handoff, new page count, resize, feedback coexistence and StrictMode. |
| Low · test stability | `EditorScreen.browser.test.tsx` geometry check | Exact decimal equality can fail at subpixel boundaries in Chromium. | Assert meaningful geometry tolerances and keep exact equality only for intentionally snapped values. | Low. Confirm the expected tolerances with Core canvas tests. | Geometry at several scales and widths. |

## Editor workspace and built-book preview

The workspace currently passes project, book, preview and command data through
multiple layers. During the next refactoring, map each owner's state and
commands first. Prefer narrow domain contexts or selector-based access for
shared state (project/session, authored book, editor and preview). Keep local
UI state local and explicit props for reusable presentation components.
Avoid one all-purpose workspace context and evaluate FSD boundaries only
after identifying the domain owners. Test project replacement, save and build,
page navigation, preview isolation and rerender boundaries.

A separate usability task is opening the built Reader directly from Editor.
The existing build endpoint returns a build result, but does not publish an
HTTP preview route. Provide a development-only serving route or equivalent
host integration, preserve the editor context, and expose an explicit open
and return flow. Define behavior on failed builds and stale output; do not
ship Editor navigation in the published Reader. Do not combine this work
with the effects-system acceptance or architectural refactoring.
