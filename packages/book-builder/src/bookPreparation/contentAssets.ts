import type { BookDocument } from '../book';

import { assertContentDocument, contentMediaNodes } from '../content';

export const contentAssetPaths = (book: Pick<BookDocument, 'pages'>): readonly string[] => {
  const paths = new Set<string>();

  for (const [index, pageCur] of book.pages.entries()) {
    const document: unknown = pageCur.document;
    const referencedWindows = new Set<string>();
    const path = `pages[${index}].document`;

    assertContentDocument(document, { path, onWindowReference: (id) => referencedWindows.add(id) });

    const content = document.content.filter((node) => {
      return node.type !== 'storyWindow' || referencedWindows.has(node.attrs.id);
    });

    for (const node of contentMediaNodes(content)) {
      paths.add(node.attrs.src);

      if (node.type === 'video' && node.attrs.poster) {
        paths.add(node.attrs.poster);
      }
    }
  }

  return [...paths];
};
