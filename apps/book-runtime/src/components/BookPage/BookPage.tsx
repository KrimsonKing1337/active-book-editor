import type { ComponentType } from 'react';

import type { BookRuntime } from '@active-book/types';

import { assertContentDocument } from '@active-book/book-builder/content';

import type { PageDocument } from '@types';

import { renderNode } from '@utils/renderNode';

type BookPageProps = {
  document: PageDocument;
  page: number;
  pageId: string;
  customComponents: Record<string, ComponentType>;
  bookRuntime: BookRuntime;
};

export const BookPage = ({
  document,
  page,
  pageId,
  customComponents,
  bookRuntime,
}: BookPageProps) => {
  const documentPath = `pages[${page - 1}].document`;

  assertContentDocument(document, documentPath);

  const content = document.content ?? [];

  return (
    <div data-page-content-id={pageId}>
      {content.map((nodeCur, index) => {
        const nodePath = `${documentPath}.content[${index}]`;

        return renderNode({
          node: nodeCur,
          key: index,
          customComponents,
          bookRuntime,
          path: nodePath,
        });
      })}
    </div>
  );
};
