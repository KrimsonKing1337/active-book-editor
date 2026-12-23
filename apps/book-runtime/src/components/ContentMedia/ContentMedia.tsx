import type { BookImageNode, BookVideoNode } from '@active-book/types';

import { Img } from '@active-book/core/components/Img';
import { Video } from '@active-book/core/components/Video';

import { contentAssetUrl } from '@active-book/book-builder/content/media';

import { getMediaStyle } from './layout';

import styles from './ContentMedia.module.scss';

type ContentMediaProps = {
  node: BookImageNode | BookVideoNode;
  id: string;
};

export const ContentMedia = ({ node, id }: ContentMediaProps) => {
  const { attrs } = node;

  const src = contentAssetUrl(attrs.src);
  const style = getMediaStyle(attrs);

  if (node.type === 'image') {
    return (
      <Img
        className={styles.Media}
        data-book-media="image"
        src={src}
        alt={node.attrs.alt ?? ''}
        style={style}
      />
    );
  }

  const {
    controls = true,
    autoPlay = false,
    muted = true,
    loop = false,
    poster,
  } = node.attrs;

  let posterUrl: string | undefined;

  if (poster) {
    posterUrl = contentAssetUrl(poster);
  }

  return (
    <Video
      id={id}
      className={styles.Media}
      data-book-media="video"
      src={src}
      poster={posterUrl}
      controls={controls}
      autoPlay={autoPlay}
      muted={muted}
      loop={loop}
      style={style}
    />
  );
};
