import type {
  ComponentType,
  Key,
  ReactNode,
} from 'react';

import { Fragment } from 'react';

import type {
  AudioEffect,
  BookComponentProps,
  BookContentNode,
  BookRuntime,
} from '@active-book/types';

import {
  Carousel,
  Counter,
  H1,
  H2,
  P,
} from '@active-book/core/components';

import { type TextPresetStyles, assertContentNode } from '@active-book/book-builder/content';

// BookPage re-export would create a cycle; the Editor also consumes this renderer with its own aliases.
import { BookSegment } from '../components/BookSegment';
import { ContentMedia } from '../components/ContentMedia';

import { renderMarks } from './renderMarks';
import { renderTextActions } from './renderTextActions';

type RenderNodeParams = {
  node: unknown;
  key: Key;
  customComponents: Record<string, ComponentType>;
  bookRuntime: BookRuntime;
  textStyles?: TextPresetStyles;
  audioEffects?: ReadonlyMap<string, AudioEffect<number>>;
  openWindow?: (id: string) => void;
  onDialogSlideSelect?: (index: number) => void;
  path?: string;
};

type ValidatedNodeParams = Omit<RenderNodeParams, 'node' | 'path'> & {
  node: BookContentNode;
  path: string;
};

const renderValidatedNode = ({
  node,
  key,
  customComponents,
  bookRuntime,
  textStyles,
  audioEffects,
  openWindow,
  onDialogSlideSelect,
  path,
}: ValidatedNodeParams): ReactNode => {
  if (node.type === 'text') {
    const marks = node.marks ?? [];

    return (
      <Fragment key={key}>
        {renderMarks(node.text, { marks, textStyles })}
      </Fragment>
    );
  }

  if (node.type === 'hardBreak') {
    const marks = node.marks ?? [];

    return (
      <Fragment key={key}>
        {renderMarks(<br />, { marks, textStyles })}
      </Fragment>
    );
  }

  if (node.type === 'coreComponent') {
    const { name, package: packageName } = node.attrs;

    if (packageName) {
      const componentId = `${packageName}/${name}`;
      const CustomComponent = customComponents[componentId];

      if (!CustomComponent) {
        throw new Error(`${path}: unknown custom component "${componentId}"`);
      }

      const props: BookComponentProps = { book: bookRuntime };

      return (
        <CustomComponent key={key} {...props} />
      );
    }

    if (name === 'Counter') {
      return (
        <Counter key={key} />
      );
    }

    throw new Error(`${path}: unknown core component "${name}"`);
  }

  if (node.type === 'image' || node.type === 'video') {
    return (
      <ContentMedia key={key} node={node} id={`media:${path}`} />
    );
  }

  const content = node.content ?? [];

  let children = content.map((childCur, index) => {
    const childPath = `${path}.content[${index}]`;

    return renderValidatedNode({
      node: childCur,
      key: index,
      customComponents,
      bookRuntime,
      textStyles,
      audioEffects,
      openWindow,
      path: childPath,
    });
  });

  const isTextBlock = node.type === 'paragraph' || node.type === 'heading';

  if (isTextBlock && node.content) {
    children = renderTextActions({
      content: node.content,
      children,
      audioEffects,
      openWindow,
    });
  }

  if (node.type === 'segment') {
    const { attrs } = node;

    const effect = attrs.audioEffectId
      ? audioEffects?.get(attrs.audioEffectId)
      : undefined;

    return (
      <BookSegment key={key} attrs={attrs} effect={effect}>
        {children}
      </BookSegment>
    );
  }

  if (node.type === 'carousel') {
    const layout = onDialogSlideSelect ? 'fill' : 'flow';

    return (
      <Carousel
        key={key}
        slides={children}
        layout={layout}
        onSelect={onDialogSlideSelect}
      />
    );
  }

  if (node.type === 'carouselSlide') {
    return (
      <Fragment key={key}>
        {children}
      </Fragment>
    );
  }

  if (node.type === 'bulletList') {
    return (
      <ul key={key} data-active-book-list>
        {children}
      </ul>
    );
  }

  if (node.type === 'orderedList') {
    const { start, type } = node.attrs ?? {};

    const typeSafe = type ?? undefined;

    return (
      <ol
        key={key}
        data-active-book-list
        start={start}
        type={typeSafe}
      >
        {children}
      </ol>
    );
  }

  if (node.type === 'listItem') {
    return (
      <li key={key}>
        {children}
      </li>
    );
  }

  if (node.type !== 'paragraph' && node.type !== 'heading') {
    throw new Error(`${path}: unsupported content node`);
  }

  const textAlign = node.attrs?.textAlign ?? undefined;

  const style = textAlign && { textAlign };

  if (node.type === 'paragraph') {
    return (
      <P key={key} data-active-book-node="paragraph" style={style}>
        {children}
      </P>
    );
  }

  if (node.attrs.level === 1) {
    return (
      <H1 key={key} style={style}>
        {children}
      </H1>
    );
  }

  return (
    <H2 key={key} style={style}>
      {children}
    </H2>
  );
};

export const renderNode = ({
  node,
  path = 'node',
  ...context
}: RenderNodeParams): ReactNode => {
  assertContentNode(node, path);

  return renderValidatedNode({
    node,
    path,
    ...context,
  });
};
