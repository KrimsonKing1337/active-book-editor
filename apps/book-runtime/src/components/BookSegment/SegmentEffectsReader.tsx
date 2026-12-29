import type { PropsWithChildren } from 'react';

import { type AppWrapperProps, AppWrapper } from '@active-book/core/components/AppWrapper';

import type { BuiltBookDocument } from '@active-book/book-builder/bookPreparation/compileBookDocument';

import { SegmentEffectsContext, useSegmentEffects } from './hooks';

type SessionProps = Omit<
  AppWrapperProps,
  | 'audioDescriptions'
  | 'hardwareEffects'
  | 'registrations'
  | 'hiddenVisualEffects'
>;

type SegmentEffectsReaderProps = PropsWithChildren<SessionProps> & {
  document: BuiltBookDocument;
};

export const SegmentEffectsReader = ({ document, ...props }: SegmentEffectsReaderProps) => {
  const { context, hiddenVisualEffects } = useSegmentEffects(document);

  return (
    <SegmentEffectsContext value={context}>
      <AppWrapper
        {...props}
        audioDescriptions={document.audioEffects}
        hardwareEffects={document.hardwareEffects}
        registrations={document.visualEffects}
        hiddenVisualEffects={hiddenVisualEffects}
      />
    </SegmentEffectsContext>
  );
};
