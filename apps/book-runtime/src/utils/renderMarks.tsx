import type { ReactNode } from 'react';

import type { BookTextMark } from '@active-book/types';

import {
  type TextPresetStyles,
  getInlineTextStyle,
  resolveTextStyle,
} from '@active-book/book-builder/content/textStyle';

const linkRel = (value: string | null | undefined): string => {
  const valueSafe = value ?? '';
  const tokens = valueSafe.split(/\s+/);
  const safeTokens = tokens.filter((cur) => cur && cur.toLowerCase() !== 'opener');
  const relations = new Set(safeTokens);

  relations.add('noopener');
  relations.add('noreferrer');

  return [...relations].join(' ');
};

type RenderMarksOptions = {
  marks: BookTextMark[];
  textStyles?: TextPresetStyles;
};

export const renderMarks = (content: ReactNode, { marks, textStyles }: RenderMarksOptions): ReactNode => {
  let result = content;

  const textStyle = marks.find((markCur) => {
    return markCur.type === 'textStyle';
  });

  if (textStyle) {
    const resolved = resolveTextStyle(textStyle.attrs, textStyles);

    const names = marks.map(({ type }) => type);
    const namesSet = new Set(names);

    const style = getInlineTextStyle(resolved, namesSet);

    result = (
      <span style={style} data-book-text-motion={resolved.motion}>
        {result}
      </span>
    );
  }

  // ProseMirror serializes the first mark as the outermost wrapper.
  for (let index = marks.length - 1; index >= 0; index -= 1) {
    const mark = marks[index];

    switch (mark.type) {
      case 'bold':
        result = (
          <strong>
            {result}
          </strong>
        );

        break;
      case 'italic':
        result = (
          <em>
            {result}
          </em>
        );

        break;
      case 'strike':
        result = (
          <s>
            {result}
          </s>
        );

        break;
      case 'underline':
        result = (
          <u>
            {result}
          </u>
        );

        break;
      case 'code':
        result = (
          <code>
            {result}
          </code>
        );

        break;
      case 'textStyle':
      case 'textAction':
        break;
      case 'link': {
        const { attrs } = mark;
        const { href, rel } = attrs;

        const target = attrs.target ?? undefined;
        const className = attrs.class ?? undefined;
        const linkedRel = linkRel(rel);

        result = (
          <a
            href={href}
            target={target}
            rel={linkedRel}
            className={className}
          >
            {result}
          </a>
        );

        break;
      }
      default: {
        const jsonString = JSON.stringify(mark);

        throw new Error(`Unsupported reader mark: ${jsonString}`);
      }
    }
  }

  return result;
};
