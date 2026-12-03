import type { BookPage } from '@active-book/book-builder/book';

import type { PageChangeRequest } from '../../book/pageChanges';

import styles from './Pages.module.scss';

export type OnExtendEffects = (options: {
  pageId: string;
  direction: -1 | 1;
}) => void;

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
  const activeIndex = pages.findIndex(({ id }) => id === activeId);

  const canExtendFromPrevious = activeIndex > 0;
  const canExtendFromNext = activeIndex >= 0 && activeIndex < pages.length - 1;

  return (
    <>
      <nav className={styles.Pages} aria-label="Страницы книги">
        <ol>
          {pages.map((pageCur, index) => {
            const isActive = pageCur.id === activeId;

            let current: 'page' | undefined;

            if (isActive) {
              current = 'page';
            }

            const pageNumber = index + 1;

            const buttonUpIsDisabled = disabled || index === 0;
            const buttonDownIsDisabled = disabled || index === pages.length - 1;
            const buttonDeleteIsDisabled = disabled || pages.length === 1;

            const handleMoveUp = () => {
              onChange({
                kind: 'move',
                pageId: pageCur.id,
                direction: -1,
              });
            };

            const handleMoveDown = () => {
              onChange({
                kind: 'move',
                pageId: pageCur.id,
                direction: 1,
              });
            };

            const handleDelete = () => {
              onChange({
                kind: 'delete',
                pageId: pageCur.id,
              });
            };

            return (
              <li key={pageCur.id} data-page-id={pageCur.id}>
                <button
                  aria-current={current}
                  disabled={disabled}
                  onClick={() => onSelect(pageCur.id)}
                >
                  Страница {pageNumber}
                </button>

                <button
                  className={styles.Move}
                  aria-label={`Переместить страницу ${pageNumber} вверх`}
                  disabled={buttonUpIsDisabled}
                  onClick={handleMoveUp}
                >
                  ↑
                </button>

                <button
                  className={styles.Move}
                  aria-label={`Переместить страницу ${pageNumber} вниз`}
                  disabled={buttonDownIsDisabled}
                  onClick={handleMoveDown}
                >
                  ↓
                </button>

                <button
                  aria-label={`Удалить страницу ${pageNumber}`}
                  disabled={buttonDeleteIsDisabled}
                  onClick={handleDelete}
                >
                  Удалить
                </button>
              </li>
            );
          })}
        </ol>

        <div className={styles.Actions}>
          <button disabled={disabled} onClick={() => onChange({ kind: 'append' })}>
            Добавить страницу
          </button>

          <button disabled={disabled} onClick={() => onChange({ kind: 'insert', pageId: activeId })}>
            Вставить перед текущей
          </button>

          <button disabled={disabled} onClick={() => onChange({ kind: 'copy', pageId: activeId })}>
            Копировать текущую
          </button>

          <button
            disabled={disabled || !canExtendFromPrevious}
            onClick={() => onExtendEffects({ pageId: activeId, direction: -1 })}
          >
            Назначить текущей эффекты предыдущей страницы
          </button>

          <button
            disabled={disabled || !canExtendFromNext}
            onClick={() => onExtendEffects({ pageId: activeId, direction: 1 })}
          >
            Назначить текущей эффекты следующей страницы
          </button>
        </div>
      </nav>

      <div className={styles.Notice} role="status">
        {notice}
      </div>
    </>
  );
};
