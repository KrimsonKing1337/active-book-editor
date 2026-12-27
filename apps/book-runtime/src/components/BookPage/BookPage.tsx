import type { ComponentType, ReactNode } from 'react';

import type {
  BookContentDocument,
  BookRuntime,
  BookStoryWindowNode,
} from '@active-book/types';

import {
  type StoryWindowContent,
  StoryWindowHost,
  useStoryWindowActions,
} from '@active-book/core/components';

import { type TextPresetStyles, assertContentDocument } from '@active-book/book-builder/content';

import type { PageDocument } from '@types';

import { renderNode } from '@utils/renderNode';

type BookPageProps = {
  document: PageDocument;
  page: number;
  pageId: string;
  customComponents: Record<string, ComponentType>;
  bookRuntime: BookRuntime;
  textStyles?: TextPresetStyles;
};

type RenderBlocksContext = Pick<
  BookPageProps,
  | 'bookRuntime'
  | 'customComponents'
  | 'textStyles'
> & {
  path: string;
  openWindow?: (id: string) => void;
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

    const children = renderBlocks(definition.content, {
      ...context,
      path,
    });

    return {
      title: definition.attrs.title,
      children,
    };
  };

  return (
    <>
      {renderBlocks(content, { ...context, openWindow })}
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
}: BookPageProps) => {
  const documentPath = `pages[${page - 1}].document`;

  assertContentDocument(document, {
    path: documentPath,
    onPreset: (id, path) => {
      if (!Object.hasOwn(textStyles, id)) {
        throw new Error(`${path}: unknown text preset "${id}"`);
      }
    },
  });

  const definitions = new Map<string, BookStoryWindowNode>();

  for (const nodeCur of document.content) {
    if (nodeCur.type === 'storyWindow') {
      definitions.set(nodeCur.attrs.id, nodeCur);
    }
  }

  const context = {
    path: documentPath,
    customComponents,
    bookRuntime,
    textStyles,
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
