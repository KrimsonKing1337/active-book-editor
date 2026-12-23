# Visual effects in authored and built books

A visual entry in `book.effects` has `kind: "visual"`, a stable UUID, a name,
`pageIds` and `options`. Options contain the existing visual definition,
parameters, placement, visibility, depth and optional autoplay mode. Background
and frame forms derive their values from the entry. The Builder and Editor
use the same projection of page IDs onto inclusive positional intervals.
Preview styles are transient and are flushed into the book revision before saving.

AppWrapper owns a session for its bookKey. Page changes and structural edits keep
that key; opening/New changes it. The owned session reconciles compiled descriptions
by stable ID and installs loaded definitions. Real unmount destroys it, whereas
StrictMode replay does not. Caller-supplied sessions remain caller-owned. A disposed
session cannot mutate a later book. Resource loading is scoped and cancelled by
project generation; definitions and inline components are never globally installed.

The existing TGZ loader gains a visualEffects manifest section alongside ordinary
inline components. A visual entry declares category, export and JSON defaults.
Its React implementation is wrapped as a VisualEffectDefinition using the existing
Background/Frame shell and native VisualRendererProps.
Serialized custom params and an optional componentKey reach the native renderer;
React handles type/key identity. No ReactNode instance map is retained in a session.

The Builder resolves style filters to CSS and emits only the runtime registration
and its scope. `depth.order` is the saved order. Unassigned visual effects stay
in the authored book. Assigned custom definitions and their TGZ entry and style
files are checked before publication. Renderer execution is handled by Reader.

Native TGZ manifest example:

```json
{
  "schemaVersion": 1,
  "components": {
    "Badge": { "title": "Inline badge", "entry": "./index.js", "export": "Badge" }
  },
  "visualEffects": {
    "Smoke": {
      "title": "Smoke",
      "category": "frame",
      "entry": "./index.js",
      "export": "Smoke",
      "defaultParams": { "custom": { "color": "white" } }
    }
  }
}
```

A native export receives `{ id, params, regions, ref, book }`. It exposes `play`,
`pause` and `stop` through the host ref. Methods can be no-ops when a command has
no work to do. React cleanup owns renderer resources. Source book data
contains only the definition ID and JSON params, including custom and an optional
componentKey. Package styles, modules and Blob URLs are disposed on unload.
Preview media URLs are cached for the open book, survive page changes and parameter
edits, and are revoked on project replacement/unmount. Hiding an effect changes
surface visibility without releasing its renderer or playback state.

Removed: BackgroundInstances, FrameInstances, global installed-library registry,
reader background/frame mapping, useBuiltinDeclarations, useVisualRanges and the
session ReactNode map. Public CSS/media hooks remain on the common reconciler.
createBuiltinRegistration remains a pure, shared declaration utility. Its pure
entry point has no renderer or stylesheet imports, so builder runs in Node.

Limits: author planes can still remount React surfaces; no range, geometry or
composition editor is added. Source books use the new format directly. The TGZ
loader shares the host React runtime and cannot interrupt arbitrary package code;
abort prevents its results from entering another book and releases host resources.

## Initial visual integration verification

> These results and the Core tarball workflow belong to the initial integration.
> See [How Editor uses Core](../README.md#как-подключено-ядро) for current instructions.

Verified in Linux Chromium on 2026-11-02, without changing golden screenshots:

- Types: declaration checking, NodeNext consumer tests and Bundler consumer tests.
- Core: source/browser TypeScript, 43 Jest tests, 23 Chromium lifecycle/placement/
  screenshot tests, 8 SCSS packaging tests, ESLint on changed TypeScript.
- Editor/builder/runtime: all workspace and test TypeScript; 58 unit tests; 4
  component tests; 11 Chromium tests; the editor-to-production three-page book
  scenario; editor production build; ESLint on changed TypeScript; Stylelint.
- `npm run core:package` generated and installed core 0.0.40; manifests and lock
  agree. Archives stay generated/ignored, following the existing sibling workflow.

Core Stylelint reports 17 pre-existing errors in five unchanged SCSS files
(BackgroundEffects, FrameElement, FrameShadow, FrameText and Caramelldansen).
Neither these files nor Stylelint configuration changed in this stage. No style
rules were disabled. ESLint has warnings for existing large files and hook
initialization; there are no errors in the changed code. Production builds retain
the existing large-chunk warning.

The production scenario creates a background and frame via real panels, edits
settings, checks image/video/native state across a direct disjoint-range jump,
hides/resumes the visual layer without replacing video, exits/re-enters ranges,
saves, adds/deletes a page, reloads the saved book, reorders pages, saves again,
builds through the existing UI, and reads all three routes in the built book.
Native renderer params are compared with compiled JSON; IDs, audio cleanup, page 0,
filters, ordinary inline components and native TGZ exports are asserted separately.
The project-switch case delays actual TGZ ESM evaluation, switches to New, verifies
URL disposal and absence of stale definitions, then opens the original library
again. A separate StrictMode test covers equal props, changed props, React key,
playback, session replacement and stale controller isolation.

## Story geometry and preview selection

The common regions are story, storyViewport, narrativeFrame, frame,
narrativeViewport and narrativeContent. The author plane below narrative is
belowNarrative. The page lifetime and permanent page IDs are unchanged.
Background and frame defaults now fill storyViewport, including Toolbar.

Background and frame panels expose one area selector. The derived displayRegion
is transient and never enters authored params or built registrations. A normal
edit retains independent placement/visibility, including custom coordinates,
shape masks and manual planes. Arbitrary combinations appear as "Произвольное
позиционирование". Explicitly choosing storyViewport or narrativeFrame replaces
placement with a fill and sets visibility to that region. Shape masks remain;
an enabled frame mask keeps visibility.frame and its sides relative to
narrativeFrame. Disabling that mask restores the selected fill region. Switching
areas does not change depth, lifetime or the renderer's identity.

PageEffects supplies its selected visual ID through PageEffectsProvider and
VisualBookPreview to AppWrapper.selectedVisualEffectId. Back, close, deletion,
missing effects and unmount clear the outline. Core ignores selection in reader
mode. A separate inert overlay uses the existing shared geometry, draws the outer
visibility rectangle at z-index 40, and never changes effect styles or renderer
keys. No ResizeObserver or measurement loop was added.

The existing composition screenshot explicitly selects narrativeFrame, retaining
both platform references for that restricted layout. Separate region tests check
the storyViewport default and explicit switching. Chromium tests were run on Linux;
Windows execution was unavailable. Existing large-file/hook lint warnings and Vite
bundle-size/dynamic-import warnings are unrelated to this change.
