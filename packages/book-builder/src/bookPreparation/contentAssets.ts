import type { BookCarouselSlideNode, BookContentDocument } from '@active-book/types';

import type { BookDocument } from '../book';

import { assertContentDocument } from '../content';

type AssetSourceNode = BookContentDocument['content'][number] | BookCarouselSlideNode;

const collect = (nodes: readonly AssetSourceNode[], paths: Set<string>): void => {
  for (const nodeCur of nodes) {
    const { type } = nodeCur;

    if (type === 'image' || type === 'video') {
      paths.add(nodeCur.attrs.src);

      if (type === 'video' && nodeCur.attrs.poster) {
        paths.add(nodeCur.attrs.poster);
      }
    } else if (type === 'carousel' || type === 'carouselSlide') {
      collect(nodeCur.content, paths);
    }
  }
};

export const contentAssetPaths = (book: Pick<BookDocument, 'pages'>): readonly string[] => {
  const paths = new Set<string>();

  for (const pageCur of book.pages) {
    const document: unknown = pageCur.document;

    assertContentDocument(document);
    collect(document.content, paths);
  }

  return [...paths];
};
