import type { PropsWithChildren, ReactNode } from 'react';

import type { AuthoredEffect, VisualEffectDefinition } from '@active-book/types';

import type { Config } from '@active-book/core/@types';

import type { BookDocument } from '@active-book/book-builder/book';

type IsolatedPreview = {
  effect: AuthoredEffect;
  number: number
};

export type VisualBookPreviewProps = PropsWithChildren & {
  book: BookDocument;
  pageId: string;
  session: number;
  config: Config;
  definitions: VisualEffectDefinition[];
  showBackgrounds: boolean;
  showFrameEffects: boolean;
  editorTools: ReactNode;
  isolatedPreview?: IsolatedPreview;
};
