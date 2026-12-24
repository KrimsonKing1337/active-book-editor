import type { AuthoredEffect } from '@active-book/types';

import type { BookDocument } from '@active-book/book-builder/book';

export const pageDocument = (text: string) => ({
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      attrs: { textAlign: null },
      content: [{ type: 'text', text }],
    },
  ],
});

export const scopeEffect = (pageIds: string[], name = 'Общий эффект'): AuthoredEffect => ({
  id: crypto.randomUUID(),
  kind: 'vibration',
  name,
  pageIds,
  options: { duration: 50 },
});

export const structureBook = (pageIds: string[], effects: AuthoredEffect[] = []): BookDocument => ({
  type: 'book',
  textPresets: [],
  effectFolders: [],
  pages: pageIds.map((id) => ({ id, document: pageDocument(id) })),
  effects,
});
