# Linear books with multiple pages

The current `book.json` format is an ordered book, not an individual TipTap doc:

```json
{
  "type": "book",
  "pages": [
    {
      "id": "permanent-page-id",
      "document": {
        "type": "doc",
        "content": [{ "type": "paragraph" }]
      }
    }
  ],
  "effectFolders": [],
  "textPresets": [],
  "effects": []
}
```

`packages/book-builder/src/book` owns this shared envelope and its validation.
Editor storage, project services and Builder use the same type. The book owns
effects in `book.effects`; each effect has its own UUID and a set of page IDs.
Page IDs are nonempty and unique. The book contains at least one author page.
Runtime page numbers are one-based. Page 0 is the technical audio-unlock screen.


## Editing and history

EditorScreen supplies the existing core StoreProvider, MemoryRouter and AppModeContext.
EditorWorkspace owns one TipTap editor and a book state through `useBookPages`.
It uses AppWrapper directly because core App's static `PageN` imports do not
represent editor documents. The same existing useGoToPage and Redux page position
serve both the page list and Toolbar. No new router or navigation store is added.

Each TipTap update copies the active document into the canonical book. Switching
first flushes pending CSS previews and captures the current document. A fresh
EditorState restores the target content.
Plugin state, selection and undo/redo are reset: returning to a page does not
restore its old undo stack, and undo on one page cannot modify another page.
There is no global structural undo history.

Node views may flush React synchronously, so navigation's state replacement runs
in a guarded microtask outside the React commit. A superseded selection is cancelled.
PageWrapper and AudioInstances are keyed by project session and persistent page
ID. Their legacy cleanup runs on page changes, while AppWrapper/StoryVisualRoot
remain mounted. Effect forms derive their values from the book. Audio preview and
asynchronous form callbacks are scoped to the current page and project.

## Text presets

Select text and choose **Пресет текста** in **Формат**. **Пресеты произведения**
opens the book's catalog for creating, editing and renaming definitions. A builtin
is copied into the book on first use. Editing a definition changes the appearance
of its linked runs across the book. To delete a definition, first detach all
linked runs. **Отвязать пресет** keeps their resolved formatting as local values.

Each `book.textPresets` entry contains a stable `id`, a `name` and a `style`.
IDs are nonempty, case-sensitive strings without surrounding whitespace and
must be unique in the book's catalog. Renaming or editing a preset preserves its
ID. The Editor generates UUIDs when creating custom presets.

The `ab.` prefix is reserved for ActiveBook. The catalog accepts the builtin IDs
`ab.preset.action`, `ab.preset.link`, `ab.preset.comment`, and `ab.preset.easterEgg`.
The mixed-selection value `ab.internal.mixed` is used only in the Editor UI.
`mixed` is a valid custom preset ID.

The text mark stores a reference and its own properties. This mark uses the
book's Trigger style with regular weight and the base background.

```json
{
  "type": "textStyle",
  "attrs": {
    "presetId": "ab.preset.action",
    "overrides": { "weight": 400, "backgroundColor": null }
  }
}
```

An omitted override inherits the preset. An explicit `null` uses the base value
for that property. Use `presetId: null` for local formatting. Explicit bold and
underline marks take precedence. Presets affect presentation, and link marks
continue to provide normal hyperlinks.

Applying or detaching a preset is part of the current page's undo history.
Catalog edits are book changes. If page undo restores a reference to a recently
removed definition, the editor restores that definition in the book as well.
The build contains one entry in `textStyles` for each used preset.

## Effect catalog

The effect window shows the current page by default. Clearing the page filter
includes every effect and empty folders. A folder name match reveals the folder
and its effects that pass the page and kind filters. The name sort affects the
view, with folders before root effects and UUIDs breaking comparisons that
otherwise tie. Search, filters, open folders and scroll position belong to the
window and stay available when returning from effect settings.

`book.effectFolders` contains flat UUID/name pairs. An optional effect `folderId`
links an existing folder. Renaming and moving preserve the effect's behavior.
Folder deletion can move its effects to the root or remove them from the book.
Both actions show the number of affected effects and require confirmation.

The range input accepts page numbers and intervals, such as `1, 3–5`. Changes
are saved as stable page IDs. An unfinished input requires renewal when the
page order changes. A folder's scope command appends assignments or replaces
them across all members, including those hidden by filters. Empty replacement
leaves those effects unassigned. The folder itself has no scope.

## Page structure and effect scopes

The page strip shows the current order and selection. Use the up/down buttons
to move a page one position. The actions beside the page list append a blank page,
insert one before the current page, or copy the current page immediately after
it. New pages and copies receive new IDs and become active. A move keeps the
current selection by ID. Deleting the selected page chooses the next page at
that position or the preceding last page. The book must retain at least one page.

Structural changes keep existing assignments, except that deletion removes the
deleted ID. A page copy deep-copies the document, retaining asset paths and
component references. Page content has no book-level component instance IDs.
The copy gets no effect assignments. If its source has assigned effects, the
editor explains this in the change confirmation or as an inline status.

The editor projects scopes into positional ranges with `projectPageIds`. It
compares which surviving pages share an interval, so shifting positions or
reordering pages within the same group leaves continuity intact. Inserting an
unassigned page inside a range splits it. Moving or deleting an unassigned
separator can merge groups. Losing the only assigned page leaves the effect
in the book with an empty scope.

The confirmation lists all affected effects and their before/after ranges.
Page deletion uses that same dialog, even when no scope changes require
confirmation. The proposal remains private until accepted. If the book revision
changes, the editor prepares it again from the latest snapshot and shows any
changed consequences before proceeding. Replacing the project discards the
proposal. A successful operation publishes the entire update in one revision.

The previous/next-page effect actions add the current page to the scopes of all
effects assigned to that neighbor. They preserve existing assignments, apply
without confirmation, and only advance the revision when assignments change.

## Persistence

All saves write the entire book. Text, effect edits and structural operations
advance a monotonic book revision. Structural edits therefore participate in the
saved indicator, autosave and beforeunload warning even without text edits.
Switching captures changes in memory immediately; disk writes use the existing
1.5-second autosave delay or explicit Save / Ctrl/Cmd+S.

Manual and automatic writes share one promise queue, including project creation.
Each queued job reads the latest snapshot when it starts; an older queued autosave
cannot overwrite a newer manual snapshot. Only a successful save of the current
revision clears dirty state. Failures leave later jobs usable. Project replacement
clears the timer, waits for writes and changes its session token so obsolete jobs
cannot mark a newly opened book saved. Opening/restoring a project loads page 1.
New Project creates one new ID. Existing project-directory and recent-handle
storage are reused.

Moving or adding pages preserves assignments. Deleting a page removes its ID
from all effects in the same revision. Effects with empty assignments stay editable.
Effect edits use the book revision and autosave independently of TipTap history.

## Isolated effect preview

Open **Открыть стенд** in an effect's settings. The existing canvas shows a
read-only sample and just the selected authored effect, including effects
assigned to other pages or with an empty scope. **Вернуться к странице**
restores the actual page and keeps its effect settings open. Going to the
catalog, closing the window, deleting the selected effect, selecting another
page or opening another book ends the stand. Collapsing the settings window
keeps the stand open and releases any playback owned by the collapsed form.

The authoring TipTap instance stays alive. Its React content host and node
views are detached while the sample is visible. The same document, selection,
history and narrative scroll are available on return to the same page. Saved
and autosaved snapshots always come from the authoring editor. Settings on
the stand edit the original effect and preserve its UUID, scope and folder.

The stand registers a single visual effect against the current canvas
position. It keeps the Core story regions, theme, renderer definitions and
visual controllers. Registration owners change at mode boundaries so a
previous playback session cannot control a reopened effect. The editor's
technical video and frame previews remain available. Author autoplay stays
reserved for the Reader. Manual audio and hardware checks use the existing
controllers. Project assets stay in the shared project cache for reuse.

The stand reports an unset asset, a failed media load and a missing visual
definition separately. Other effects are absent from its authored
registrations. Context switches discard old form callbacks, including loading
messages and writes from an import completed after a settings instance closes.

The sample, canvas activation and catalog preferences are Editor state.
The authored and built formats keep the same pages and effect contracts.
Hardware transport automation uses test doubles. Physical Native and Web
device checks are listed in [the acceptance follow-up](effect-system-follow-up.md).

## Builder and Reader

Builder validates authored data, resolves page IDs to inclusive intervals and
writes `audioEffects`, `visualEffects` and `hardwareEffects` for the existing
controllers. An assigned effect with an unset resource produces a warning
and is excluded from the runtime. An explicitly referenced missing local file
or used custom definition causes a build error.

The built Reader derives the page count from the array. BookPage receives content
and a permanent ID. AppWrapper owns the runtime collections across navigation.

### Opening a built book from Editor

Start Editor locally with `npm run dev`. **Собрать книгу** saves the current
authored document through the normal project save queue and sends it to Builder.
**Предпросмотр** performs the same build and opens the result in a new tab.
A project directory must be selected first, to avoid competing browser
activation requirements for the directory picker and the new tab.
The tab is reserved synchronously on click to avoid popup blocking; a failed
or cancelled build closes it. The Editor keeps its page, history, catalog and
stand. To view later edits, use Preview again.

The build plugin starts one loopback-only Vite preview server on demand using
Vite's JavaScript API, and reuses it until Editor stops. It serves only
`dist-book/` with standard Vite static file handling, including media ranges.
The output is checked for symlinks before serving. Requests are unavailable
during an Editor build and after a failed build; a successful build restores
availability. Responses use `Cache-Control: no-store`.

This is a local development workflow with one shared build directory, not a
deployment service or a snapshot of every build. Previously opened tabs may
need to be reopened after rebuilding. Do not modify the output or run a CLI
build concurrently with the Editor or its preview. Builder uses a relative
Vite base; the dotLottie WASM URL is relative to the Reader HTML.
`npm run build:book` and `npm run preview` remain available for CLI use.

## Core integration

Core's `AppWrapper` owns a visual session for the opened book. It adjusts the
session's page-count bounds when the book structure changes. Reader registers the
Builder's runtime effects and definitions. Editor derives registrations from the
author model and live styles. The normal canvas and the isolated stand use the
same Core session and replace their registration owner when the mode changes.

## Checks

Follow the [Editor setup instructions](../README.md#установка-с-нуля) and
[build the linked Core checkout](../README.md#как-подключено-ядро).
Run the relevant checks from the Editor root after
[preparing Chromium](../README.md#проверки):

```sh
npm run check
npm run test:unit
npm run test:component
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:browser
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:runtime
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:tgz:workflow
npm run build:editor
```

The editor browser cases use real TipTap, OPFS storage and IndexedDB. They cover
three distinct texts, switching, isolated undo/redo, structural autosave, explicit
Save and Ctrl+S, delayed writes, permanent IDs, reorder/delete/minimum page count,
new/reopened projects, distinct frame settings, real audio and a custom TGZ.
The production-runtime test opens the fixture in the real editor, changes text
and page order, confirms the changed scopes, and clicks Build Book. It then serves that production output and
reads all three pages forward/backward, checking the edited text, page 0, count,
IDs, effects, audio cleanup, a custom component and a custom effect.

The Linux composition reference is reviewed and updated for the real 1-of-1 page
counter. Browser checks run in Chromium on Linux. The existing Windows reference
needs regeneration/review on Windows after this intentional UI change; see the
platform-specific screenshot workflow in tests/editor-effects/README.md.


Visual declarations, runtime lifetimes and the TGZ manifest are documented in
[visual-effects-integration.md](visual-effects-integration.md).
