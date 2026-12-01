import { act, renderHook } from '@testing-library/react';
import {
  expect,
  test,
  vi,
} from 'vitest';

import type { BookDocument } from '@active-book/book-builder/book';

import { type PendingPageChange, usePageStructure } from '../usePageStructure';

import {
  pageDocument,
  scopeEffect,
  structureBook,
} from './structureFixture';

const renderStructure = (initial = structureBook([
  'A',
  'B',
  'C',
], [scopeEffect(['A', 'B'])])) => {
  let book = initial;
  let revision = 1;
  let session = 1;

  const publish = vi.fn((next: BookDocument) => {
    book = next;
    revision += 1;
  });
  const readBook = vi.fn(() => ({
    book,
    revision,
    session,
  }));
  const { result } = renderHook(() => usePageStructure({
    readBook,
    getSession: () => session,
    applyPageChange: (change) => publish(change.book),
    publish,
  }));

  const requestInsert = () => {
    act(() => result.current.requestPageChange({ kind: 'insert', pageId: 'B' }));

    return requirePending(result.current.pending);
  };

  const replaceSession = () => {
    session += 1;
  };

  return {
    result,
    publish,
    requestInsert,
    readBook,
    replaceSession,
  };
};

const requirePending = (change: PendingPageChange | null) => {
  if (!change) {
    throw new Error('Expected a pending change');
  }

  return change;
};

test('a proposal is private until approved, and a duplicate click can only apply it once', () => {
  const {
    result,
    publish,
    requestInsert,
    readBook,
  } = renderStructure();
  const pending = requestInsert();
  expect(readBook().book.pages).toHaveLength(3);
  expect(readBook().revision).toBe(1);
  expect(publish).not.toHaveBeenCalled();

  act(() => result.current.cancelPageChange());
  act(() => result.current.confirmPageChange(pending));
  expect(publish).not.toHaveBeenCalled();
  expect(readBook().book.pages).toHaveLength(3);

  const accepted = requestInsert();
  act(() => {
    result.current.confirmPageChange(accepted);
    result.current.confirmPageChange(accepted);
  });
  expect(publish).toHaveBeenCalledTimes(1);
  expect(result.current.pending).toBeNull();
  expect(readBook().revision).toBe(2);
  expect(readBook().book).toBe(accepted.prepared.book);
});

test('repreparation keeps newer content and style settings when consequences stay the same', () => {
  const first = structureBook([
    'A',
    'B',
    'C',
  ], [scopeEffect(['A', 'B'])]);
  const {
    result,
    publish,
    readBook,
    requestInsert,
  } = renderStructure(first);
  const pending = requestInsert();
  const afterEdit: BookDocument = {
    ...first,
    pages: [
      { ...first.pages[0], document: pageDocument('new text') },
      ...first.pages.slice(1),
    ],
    effects: [...first.effects, scopeEffect(['C'])],
  };
  const afterStyle = {
    ...afterEdit,
    effects: [
      ...afterEdit.effects,
      {
        id: crypto.randomUUID(),
        kind: 'visual',
        name: 'Style committed during confirmation',
        pageIds: ['C'],
        options: {
          definitionId: 'builtin.background',
          params: { kind: 'background', style: { backgroundColor: 'blue' } },
          placement: { region: 'storyViewport' },
          depth: { plane: 'background' },
        },
      },
    ],
  } satisfies BookDocument;

  // A snapshot may flush pending styles after the request and before reading the revision.
  readBook.mockImplementationOnce(() => {
    publish(afterStyle);

    return {
      book: afterStyle,
      revision: 2,
      session: 1,
    };
  });
  act(() => result.current.confirmPageChange(pending));
  expect(result.current.pending).toBeNull();
  expect(readBook().book.pages[0].document).toEqual(pageDocument('new text'));
  expect(readBook().book.effects).toEqual(afterStyle.effects);
  expect(publish).toHaveBeenCalledTimes(2);
});

test('new affected effects replace the existing confirmation and require a fresh approval', () => {
  const {
    result,
    publish,
    readBook,
    requestInsert,
  } = renderStructure();
  const pending = requestInsert();
  const current = readBook().book;
  const added = scopeEffect([
    'A',
    'B',
    'C',
  ], 'Another effect');

  publish({ ...current, effects: [...current.effects, added] });
  act(() => {
    result.current.confirmPageChange(pending);
    result.current.confirmPageChange(pending);
  });
  const updated = requirePending(result.current.pending);

  expect(updated.prepared.summary.consequences.map(({ id }) => id)).toEqual([current.effects[0].id, added.id]);
  expect(readBook().book.pages).toHaveLength(3);
  expect(publish).toHaveBeenCalledTimes(1);

  act(() => result.current.confirmPageChange(updated));
  expect(readBook().book.pages).toHaveLength(4);
  expect(readBook().book.effects[1]).toBe(added);
  expect(publish).toHaveBeenCalledTimes(2);
});

test('a request cannot land in another session or run after its anchor is removed', () => {
  const {
    result,
    publish,
    requestInsert,
    replaceSession,
    readBook,
  } = renderStructure();
  const oldSession = requestInsert();
  replaceSession();
  readBook.mockClear();

  act(() => result.current.confirmPageChange(oldSession));
  expect(readBook).not.toHaveBeenCalled();
  expect(publish).not.toHaveBeenCalled();
  expect(result.current.pending).toBeNull();
});

test('an anchor deleted in the same session invalidates the proposed insertion', () => {
  const {
    result,
    publish,
    requestInsert,
  } = renderStructure();
  const oldAnchor = requestInsert();
  publish(structureBook(['A', 'C']));

  act(() => result.current.confirmPageChange(oldAnchor));
  expect(publish).toHaveBeenCalledTimes(1);
  expect(result.current.pending).toBeNull();
  expect(result.current.notice).toContain('Операция отменена');
});

test('a copy notice is nonblocking and scope extension publishes only on actual changes', () => {
  const initial = structureBook([
    'A',
    'B',
    'C',
  ], [scopeEffect(['A', 'C'])]);
  const {
    result,
    publish,
    readBook,
  } = renderStructure(initial);

  act(() => result.current.requestPageChange({ kind: 'copy', pageId: 'C' }));
  expect(result.current.notice).toContain('Копия не наследует');
  expect(result.current.pending).toBeNull();
  expect(readBook().book.pages).toHaveLength(4);
  expect(readBook().book.effects).toBe(initial.effects);

  act(() => result.current.extendPageEffects({ pageId: 'B', direction: -1 }));
  expect(readBook().book.effects[0].pageIds).toEqual([
    'A',
    'C',
    'B',
  ]);
  expect(result.current.pending).toBeNull();
  expect(readBook().revision).toBe(3);

  act(() => result.current.extendPageEffects({ pageId: 'B', direction: 1 }));
  expect(readBook().revision).toBe(3);
  expect(publish).toHaveBeenCalledTimes(2);
});
