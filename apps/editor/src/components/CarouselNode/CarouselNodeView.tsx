import type { NodeViewProps } from '@tiptap/react';

import {
  NodeViewContent,
  NodeViewWrapper,
  useEditorState,
} from '@tiptap/react';

import { activeSlide } from './state';

import styles from './CarouselNode.module.scss';

export type CarouselNodeViewChangeAction = 'add' | 'delete' | 'left' | 'right';

export const CarouselNodeView = ({
  node,
  editor,
  getPos,
}: NodeViewProps) => {
  const index = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const position = getPos();

      if (position === undefined) {
        return 0;
      }

      return activeSlide(current.state, position);
    },
  });

  const select = (slide: number) => {
    const position = getPos();

    if (position !== undefined) {
      editor.commands.selectCarouselSlide(position, slide);
      editor.commands.focus();
    }
  };

  const change = (action: CarouselNodeViewChangeAction) => {
    const position = getPos();

    if (position !== undefined) {
      editor.commands.changeCarouselSlides(position, action);
      editor.commands.focus();
    }
  };

  const selectCarousel = () => {
    const position = getPos();

    if (position !== undefined) {
      editor.commands.setNodeSelection(position);
      editor.commands.focus();
    }
  };

  const slides = Array.from({ length: node.childCount }, (_, slide) => slide);

  const deleteButtonDisabled = node.childCount === 1;
  const moveLeftButtonDisabled = index === 0;
  const moveRightButtonDisabled = index === node.childCount - 1;

  return (
    <NodeViewWrapper className={styles.Carousel} data-editor-carousel>
      <div
        className={styles.Controls}
        contentEditable={false}
        role="group"
        aria-label="Настройки карусели"
      >
        <button type="button" onClick={selectCarousel}>
          Выделить карусель
        </button>

        <div className={styles.SlideList} role="group" aria-label="Слайды">
          {slides.map((slideCur) => {
            const label = `Слайд ${slideCur + 1}`;
            const ariaPressed = index === slideCur;

            return (
              <button
                key={slideCur}
                type="button"
                aria-pressed={ariaPressed}
                onClick={() => select(slideCur)}
              >
                {label}
              </button>
            );
          })}
        </div>

        <button type="button" onClick={() => change('add')}>
          Добавить слайд
        </button>

        <button type="button" disabled={deleteButtonDisabled} onClick={() => change('delete')}>
          Удалить слайд
        </button>

        <button type="button" disabled={moveLeftButtonDisabled} onClick={() => change('left')}>
          Переместить слайд влево
        </button>

        <button type="button" disabled={moveRightButtonDisabled} onClick={() => change('right')}>
          Переместить слайд вправо
        </button>
      </div>

      <NodeViewContent className={styles.Content} />
    </NodeViewWrapper>
  );
};
