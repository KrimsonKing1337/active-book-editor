import { useLayoutEffect } from 'react';

import type { VisualEffectDefinition, VisualEffectRegistration } from '@active-book/types';

import {
  useVisualEffects,
  useVisualRegistrations,
} from '@active-book/core/controllers/visualEffects';

type PreviewRegistrationsProps = {
  pageCount: number;
  registrations: readonly VisualEffectRegistration[];
  definitions: readonly VisualEffectDefinition[];
};

export const PreviewRegistrations = ({
  pageCount,
  registrations,
  definitions,
}: PreviewRegistrationsProps) => {
  const session = useVisualEffects();

  useLayoutEffect(() => {
    session?.setPageCount(pageCount);
  }, [pageCount, session]);

  useVisualRegistrations({
    session,
    registrations,
    definitions,
  });

  return null;
};
