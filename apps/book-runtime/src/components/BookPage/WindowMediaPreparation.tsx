import type { BookStoryWindowNode } from '@active-book/types';

import { usePageMediaSource } from '@active-book/core/hooks/pagePresentation';

import { contentAssetUrl, contentMediaNodes } from '@active-book/book-builder/content';

type MediaSource = {
  kind: 'image' | 'video';
  src: string;
};

const PrepareSource = ({ kind, src }: MediaSource) => {
  usePageMediaSource(kind, src);

  return null;
};

type WindowMediaPreparationProps = {
  definitions: ReadonlyMap<string, BookStoryWindowNode>;
};

export const WindowMediaPreparation = ({ definitions }: WindowMediaPreparationProps) => {
  const sources = new Map<string, MediaSource>();

  const add = (kind: MediaSource['kind'], path: string) => {
    const src = contentAssetUrl(path);

    sources.set(`${kind}:${src}`, { kind, src });
  };

  for (const windowCur of definitions.values()) {
    for (const nodeCur of contentMediaNodes(windowCur.content)) {
      add(nodeCur.type, nodeCur.attrs.src);

      if (nodeCur.type === 'video' && nodeCur.attrs.poster) {
        add('image', nodeCur.attrs.poster);
      }
    }
  }

  return Array.from(sources, ([key, source]) => (
    <PrepareSource key={key} {...source} />
  ));
};
