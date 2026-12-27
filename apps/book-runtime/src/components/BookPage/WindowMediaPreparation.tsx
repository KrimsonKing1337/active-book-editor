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

  for (const window of definitions.values()) {
    for (const node of contentMediaNodes(window.content)) {
      add(node.type, node.attrs.src);

      if (node.type === 'video' && node.attrs.poster) {
        add('image', node.attrs.poster);
      }
    }
  }

  return Array.from(sources, ([key, source]) => (
    <PrepareSource key={key} {...source} />
  ));
};
