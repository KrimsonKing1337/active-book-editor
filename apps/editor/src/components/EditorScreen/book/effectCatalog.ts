import type { BookDocument } from '@active-book/book-builder/book';

export type CatalogData = Pick<BookDocument, 'effectFolders' | 'effects'>;

export type CatalogSnapshot = CatalogData & {
  revision: number;
  pageIds: string[];
};

export type CatalogAccess = CatalogData & {
  read: () => CatalogSnapshot | null;
  write: (next: CatalogData, revision: number) => boolean;
};
