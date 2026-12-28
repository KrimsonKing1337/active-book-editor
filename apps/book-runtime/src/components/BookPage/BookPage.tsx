import type { ComponentType, ReactNode } from 'react';

import type {
  AudioEffect,
  BookContentDocument,
  BookRuntime,
  BookStoryWindowNode,
} from '@active-book/types';

import {
  type StoryWindowContent,
  StoryWindowHost,
  useStoryWindowActions,
} from '@active-book/core/components';

import {
  type TextPresetStyles,
  assertContentDocument,
} from '@active-book/book-builder/content';

import type { PageDocument } from '@types';

import { renderNode } from '@utils/renderNode';

import { WindowMediaPreparation } from './WindowMediaPreparation';

type BookPageProps = {
  document: PageDocument;
  page: number;
  pageId: string;
  customComponents: Record<string, ComponentType>;
  bookRuntime: BookRuntime;
  textStyles?: TextPresetStyles;
  audioEffects?: ReadonlyMap<string, AudioEffect<number>>;
};

type RenderBlocksContext = Pick<
  BookPageProps,
  | 'audioEffects'
  | 'bookRuntime'
  | 'customComponents'
  | 'textStyles'
> & {
  path: string;
  openWindow?: (id: string) => void;
  onDialogSlideSelect?: (index: number) => void;
};

const renderBlocks = (
  blocks: BookContentDocument['content'],
  context: RenderBlocksContext,
) => {
  return blocks.map((node, index) => {
    if (node.type === 'storyWindow') {
      return null;
    }

    const path = `${context.path}.content[${index}]`;

    return renderNode({
      ...context,
      node,
      key: index,
      path,
    });
  });
};

type PageWindowsProps = {
  definitions: ReadonlyMap<string, BookStoryWindowNode>;
  content: BookContentDocument['content'];
  context: RenderBlocksContext;
};

const PageWindows = ({
  definitions,
  content,
  context,
}: PageWindowsProps) => {
  const { open } = useStoryWindowActions();

  const openWindow = (id: string) => {
    open({
      kind: 'content',
      contentId: id,
      canClose: true,
    });
  };

  const resolveContent = (id: string): StoryWindowContent => {
    const definition = definitions.get(id);

    if (!definition) {
      throw new Error(`Unknown story window "${id}" on this page`);
    }

    const path = `${context.path}.storyWindow[${id}]`;
    const isSingleCarousel = definition.content.length === 1 && definition.content[0].type === 'carousel';

    return {
      title: definition.attrs.title,
      nodes: definition.content,

      render(onSelect) {
        const onDialogSlideSelect = isSingleCarousel ? onSelect : undefined;

        return renderBlocks(definition.content, {
          ...context,
          path,
          onDialogSlideSelect,
        });
      },
    };
  };

  return (
    <>
      {renderBlocks(content, { ...context, openWindow })}
      <WindowMediaPreparation definitions={definitions} />
      <StoryWindowHost resolveContent={resolveContent} />
    </>
  );
};

export const BookPage = ({
  document,
  page,
  pageId,
  customComponents,
  bookRuntime,
  textStyles = {},
  audioEffects,
}: BookPageProps) => {
  const documentPath = `pages[${page - 1}].document`;
  const referencedWindows = new Set<string>();

  assertContentDocument(document, {
    path: documentPath,
    onPreset: (id, path) => {
      if (!Object.hasOwn(textStyles, id)) {
        throw new Error(`${path}: unknown text preset "${id}"`);
      }
    },
    onWindowReference: (id) => referencedWindows.add(id),
  });

  const definitions = new Map<string, BookStoryWindowNode>();

  for (const nodeCur of document.content) {
    if (nodeCur.type === 'storyWindow' && referencedWindows.has(nodeCur.attrs.id)) {
      definitions.set(nodeCur.attrs.id, nodeCur);
    }
  }

  const context = {
    path: documentPath,
    customComponents,
    bookRuntime,
    textStyles,
    audioEffects,
  };

  let children: ReactNode;

  if (definitions.size) {
    children = (
      <PageWindows
        definitions={definitions}
        content={document.content}
        context={context}
      />
    );
  } else {
    children = renderBlocks(document.content, context);
  }

  return (
    <div data-page-content-id={pageId}>
      {children}
    </div>
  );
};
