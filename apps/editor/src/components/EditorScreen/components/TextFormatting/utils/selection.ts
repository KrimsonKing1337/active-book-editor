import type { Mark } from '@tiptap/pm/model';
import { type EditorState, NodeSelection } from '@tiptap/pm/state';

import { readTextStyle } from './commands';

export const mixedTextPresetId = 'ab.internal.mixed';

const readRun = (marks: readonly Mark[]) => {
  const names = marks.map(({ type }) => type.name);
  const namesSet = new Set(names);

  const { presetId, overrides } = readTextStyle(marks);

  const color = overrides.color?.toLowerCase() ?? overrides.color;
  const backgroundColor = overrides.backgroundColor?.toLowerCase() ?? overrides.backgroundColor;

  return {
    bold: namesSet.has('bold'),
    italic: namesSet.has('italic'),
    underline: namesSet.has('underline'),
    strike: namesSet.has('strike'),
    presetId,
    color,
    backgroundColor,
    fontSize: overrides.fontSize,
    fontFamily: overrides.fontFamily,
    weight: overrides.weight,
    underlineStyle: overrides.underline,
    opacity: overrides.opacity,
    motion: overrides.motion,
  };
};

type FormattingRun = ReturnType<typeof readRun>;

type FormattingSelection = {
  [Key in keyof FormattingRun]: FormattingRun[Key] | 'mixed'
};

const commonValue = <T>(previous: T | 'mixed', next: T): T | 'mixed' => {
  if (previous === next) {
    return next;
  }

  return 'mixed';
};

const mergeRuns = (previous: FormattingSelection, next: FormattingRun): FormattingSelection => {
  let presetId = previous.presetId;

  if (presetId !== next.presetId) {
    presetId = mixedTextPresetId;
  }

  return {
    bold: commonValue(previous.bold, next.bold),
    italic: commonValue(previous.italic, next.italic),
    underline: commonValue(previous.underline, next.underline),
    strike: commonValue(previous.strike, next.strike),
    presetId,
    color: commonValue(previous.color, next.color),
    backgroundColor: commonValue(previous.backgroundColor, next.backgroundColor),
    fontSize: commonValue(previous.fontSize, next.fontSize),
    fontFamily: commonValue(previous.fontFamily, next.fontFamily),
    weight: commonValue(previous.weight, next.weight),
    underlineStyle: commonValue(previous.underlineStyle, next.underlineStyle),
    opacity: commonValue(previous.opacity, next.opacity),
    motion: commonValue(previous.motion, next.motion),
  };
};

const isFormatAllowed = (marks: readonly Mark[]): boolean => {
  return !marks.some(({ type }) => type.name === 'code');
};

export const readTextFormatting = (state: EditorState): FormattingSelection | null => {
  const {
    selection,
    doc,
    storedMarks,
  } = state;

  const {
    $from,
    from,
    to,
    empty,
  } = selection;

  if (selection instanceof NodeSelection) {
    return null;
  }

  if (empty) {
    const marks = storedMarks ?? $from.marks();

    if (!$from.parent.inlineContent || !isFormatAllowed(marks)) {
      return null;
    }

    return readRun(marks);
  }

  let formatting: FormattingSelection | null = null;

  doc.nodesBetween(from, to, (node) => {
    if (!node.isText || !isFormatAllowed(node.marks)) {
      return;
    }

    const run = readRun(node.marks);

    if (formatting === null) {
      formatting = run;
    } else {
      formatting = mergeRuns(formatting, run);
    }
  });

  return formatting;
};
