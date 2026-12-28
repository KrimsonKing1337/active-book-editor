import type { BookDocument } from '../book';

import { assertContentDocument, contentMediaNodes } from '../content';

export const contentAssetPaths = (book: Pick<BookDocument, 'pages'>): readonly string[] => {
  const paths = new Set<string>();

  for (const [index, pageCur] of book.pages.entries()) {
    const document: unknown = pageCur.document;
    const referencedWindows = new Set<string>();
    const path = `pages[${index}].document`;

    assertContentDocument(document, { path, onWindowReference: (id) => referencedWindows.add(id) });

    const content = document.content.filter((nodeCur) => {
      return nodeCur.type !== 'storyWindow' || referencedWindows.has(nodeCur.attrs.id);
    });

    for (const nodeCur of contentMediaNodes(content)) {
      paths.add(nodeCur.attrs.src);

      if (nodeCur.type === 'video' && nodeCur.attrs.poster) {
        paths.add(nodeCur.attrs.poster);
      }
    }
  }

  return [...paths];
};
