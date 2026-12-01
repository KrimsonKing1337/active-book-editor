import { useState } from 'react';

import { parseScope } from './scopeRange';

type ScopeDraft = {
  value: string;
  order: string;
};

export const useScopeInput = (pageIds: readonly string[], initialValue = '') => {
  const [draft, setDraft] = useState<ScopeDraft | null>(null);
  const order = JSON.stringify(pageIds);
  const value = draft?.value ?? initialValue;
  const stale = Boolean(draft && draft.order !== order);
  const parsed = parseScope(value, pageIds);

  return {
    value,
    stale,
    invalid: parsed === null,
    reset: () => setDraft(null),
    change: (next: string) => setDraft({ value: next, order }),
    read: (latestPageIds: readonly string[]) => {
      if ((draft?.order ?? order) !== JSON.stringify(latestPageIds)) {
        return null;
      }

      return parseScope(value, latestPageIds);
    },
  };
};
