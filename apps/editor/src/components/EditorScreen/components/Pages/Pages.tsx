import {
  type KeyboardEvent,
  useLayoutEffect,
  useRef,
} from 'react';

import type { BookPage } from '@active-book/book-builder/book';

import type { PageChangeRequest } from '../../book/pageChanges';

import type { OnExtendEffects } from './PageActions';

import { PageActions } from './PageActions';

import styles from './Pages.module.scss';

export type PagesProps = {
  pages: BookPage[];
  activeId: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onChange: (request: PageChangeRequest) => void;
  onExtendEffects: OnExtendEffects;
  notice: string;
};

export const Pages = ({
  pages,
  activeId,
  disabled,
  onSelect,
  onChange,
  onExtendEffects,
  notice,
}: PagesProps) => {
  const listRef = useRef<HTMLOListElement>(null);
  const activeButtonRef = useRef<HTMLButtonElement>(null);

  const activeIndex = pages.findIndex(({ id }) => id === activeId);

  useLayoutEffect(() => {
    const list = listRef.current;
    const activeButton = activeButtonRef.current;

    if (!list || !activeButton) {
      return;
    }

    const revealActivePage = () => {
      const area = list.getBoundingClientRect();
      const page = activeButton.getBoundingClientRect();

      if (page.left < area.left) {
        list.scrollLeft += page.left - area.left;
      } else if (page.right > area.right) {
        list.scrollLeft += page.right - area.right;
      }
    };

    revealActivePage();

    if (list.contains(document.activeElement)) {
      activeButton.focus({ preventScroll: true });
    }

    const observer = new ResizeObserver(revealActivePage);

    observer.observe(list);

    return () => observer.disconnect();
    // A structural operation may move the active ID without replacing it.
  }, [
    activeId,
    activeIndex,
    pages.length,
  ]);

  const handlePageKey = (e: KeyboardEvent<HTMLOListElement>) => {
    if (disabled) {
      return;
    }

    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) {
      return;
    }

    let targetIndex = activeIndex;

    switch (e.key) {
      case 'ArrowLeft':
        targetIndex -= 1;

        break;
      case 'ArrowRight':
        targetIndex += 1;

        break;
      case 'Home':
        targetIndex = 0;

        break;
      case 'End':
        targetIndex = pages.length - 1;

        break;
      default:
        return;
    }

    e.preventDefault();

    const targetPage = pages[targetIndex];

    if (targetPage) {
      const element = listRef.current?.children[targetIndex];
      const target = element?.querySelector('button');

      target?.focus({ preventScroll: true });

      onSelect(targetPage.id);
    }
  };

  return (
    <>
      <nav className={styles.Pages} aria-label="Страницы книги" data-editor-toolbar>
        <ol ref={listRef} className={styles.List} onKeyDown={handlePageKey}>
          {pages.map(({ id }, index) => {
            const pageNumber = index + 1;
            const isActive = id === activeId;

            let current: 'page' | undefined;
            let tabIndex = -1;
            let ref: typeof activeButtonRef | undefined;

            if (isActive) {
              current = 'page';
              tabIndex = 0;
              ref = activeButtonRef;
            }

            return (
              <li key={id} data-page-id={id}>
                <button
                  ref={ref}
                  type="button"
                  aria-label={`Страница ${pageNumber}`}
                  aria-current={current}
                  disabled={disabled}
                  tabIndex={tabIndex}
                  onClick={() => onSelect(id)}
                >
                  {pageNumber}
                </button>
              </li>
            );
          })}
        </ol>

        <PageActions
          pageId={activeId}
          pageIndex={activeIndex}
          pageCount={pages.length}
          disabled={disabled}
          onChange={onChange}
          onExtendEffects={onExtendEffects}
        />
      </nav>

      <div className={styles.Notice} role="status">
        {notice}
      </div>
    </>
  );
};
