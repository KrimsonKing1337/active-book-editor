import {
  useCallback,
  useRef,
  useState,
} from 'react';

import type { BookDocument } from '@active-book/book-builder/book';

import {
  type ExtendEffectScopesOptions,
  type PageChange,
  type PageChangeRequest,
  type PreparedPageChange,
  extendEffectScopes,
  preparePageChange,
} from './pageChanges';

type BookState = {
  book: BookDocument;
  revision: number;
  session: number;
};

export type PendingPageChange = {
  operation: PageChange;
  prepared: PreparedPageChange;
  revision: number;
  session: number;
};

type PageStructureOptions = {
  readBook: () => BookState;
  getSession: () => number;
  applyPageChange: (change: PreparedPageChange) => void;
  publish: (book: BookDocument) => void;
};

const COPY_NOTICE = 'Копия не наследует назначенные исходной странице эффекты';

const createOperation = (request: PageChangeRequest): PageChange => {
  if (request.kind === 'move' || request.kind === 'delete') {
    return request;
  }

  return {
    ...request,
    newPageId: crypto.randomUUID(),
  };
};

const requiresConfirmation = ({ operation, prepared }: PendingPageChange) => {
  const isDeletion = operation.kind === 'delete';
  const hasConsequences = prepared.summary.consequences.length > 0;

  return isDeletion || hasConsequences;
};

export const usePageStructure = ({
  readBook,
  getSession,
  applyPageChange,
  publish,
}: PageStructureOptions) => {
  const [pending, setPending] = useState<PendingPageChange | null>(null);
  const [notice, setNotice] = useState('');

  const pendingRef = useRef<PendingPageChange | null>(null);

  const showConfirmation = useCallback((change: PendingPageChange | null) => {
    pendingRef.current = change;
    setPending(change);
  }, []);

  const readCurrentBook = () => {
    try {
      return readBook();
    } catch (error) {
      let message = 'Не удалось зафиксировать изменения книги';

      if (error instanceof Error) {
        message = error.message;
      }

      setNotice(message);

      return null;
    }
  };

  const requestPageChange = (request: PageChangeRequest) => {
    if (pendingRef.current) {
      return;
    }

    setNotice('');

    const state = readCurrentBook();

    if (!state) {
      return;
    }

    const {
      book,
      revision,
      session,
    } = state;

    const operation = createOperation(request);
    const prepared = preparePageChange(book, operation);

    if (!prepared) {
      return;
    }

    const change = {
      operation,
      prepared,
      revision,
      session,
    };

    if (requiresConfirmation(change)) {
      showConfirmation(change);

      return;
    }

    applyPageChange(prepared);

    if (prepared.summary.copyWithoutEffects) {
      setNotice(COPY_NOTICE);
    }
  };

  const confirmPageChange = (change: PendingPageChange) => {
    if (pendingRef.current !== change) {
      return;
    }

    showConfirmation(null);

    if (change.session !== getSession()) {
      return;
    }

    const state = readCurrentBook();

    if (!state) {
      return;
    }

    if (state.session !== change.session) {
      return;
    }

    if (state.revision === change.revision) {
      applyPageChange(change.prepared);

      return;
    }

    const prepared = preparePageChange(state.book, change.operation);

    if (!prepared) {
      setNotice('Операция отменена, потому что состав или порядок страниц изменился');

      return;
    }

    const updated = {
      ...change,
      prepared,
      revision: state.revision,
    };

    const previousSummary = JSON.stringify(change.prepared.summary);
    const currentSummary = JSON.stringify(prepared.summary);
    const hasSummaryChanged = previousSummary !== currentSummary;

    if (hasSummaryChanged) {
      const needsConfirmation = requiresConfirmation(updated);

      if (needsConfirmation) {
        showConfirmation(updated);

        return;
      }
    }

    applyPageChange(prepared);

    if (hasSummaryChanged && prepared.summary.copyWithoutEffects) {
      setNotice(COPY_NOTICE);
    }
  };

  const cancelPageChange = useCallback(() => {
    showConfirmation(null);
    setNotice('');
  }, [showConfirmation]);

  const extendPageEffects = (options: ExtendEffectScopesOptions) => {
    const state = readCurrentBook();

    if (!state) {
      return;
    }

    const next = extendEffectScopes(state.book, options);

    if (next !== state.book) {
      setNotice('');

      publish(next);
    }
  };

  return {
    pending,
    notice,
    requestPageChange,
    confirmPageChange,
    cancelPageChange,
    extendPageEffects,
  };
};
