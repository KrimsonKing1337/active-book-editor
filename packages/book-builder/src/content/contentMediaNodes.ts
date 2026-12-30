import type {
  BookContentDocument,
  BookCarouselSlideNode,
  BookImageNode,
  BookVideoNode,
} from '@active-book/types';

type MediaContainerChild = BookContentDocument['content'][number] | BookCarouselSlideNode;

export function* contentMediaNodes(nodes: readonly MediaContainerChild[]): Generator<BookImageNode | BookVideoNode> {
  for (const nodeCur of nodes) {
    const { type } = nodeCur;

    if (type === 'image' || type === 'video') {
      yield nodeCur;
    } else if (type === 'carousel' || type === 'carouselSlide' || type === 'storyWindow' || type === 'segment') {
      yield* contentMediaNodes(nodeCur.content);
    }
  }
}
