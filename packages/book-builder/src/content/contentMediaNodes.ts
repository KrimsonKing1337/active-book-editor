import type {
  BookContentDocument,
  BookCarouselSlideNode,
  BookImageNode,
  BookVideoNode,
} from '@active-book/types';

type MediaContainerChild = BookContentDocument['content'][number] | BookCarouselSlideNode;

export function* contentMediaNodes(nodes: readonly MediaContainerChild[]): Generator<BookImageNode | BookVideoNode> {
  for (const node of nodes) {
    const { type } = node;

    if (type === 'image' || type === 'video') {
      yield node;
    } else if (type === 'carousel' || type === 'carouselSlide' || type === 'storyWindow') {
      yield* contentMediaNodes(node.content);
    }
  }
}
