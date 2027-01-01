import { Node } from '@tiptap/core';

import { readSegmentHtmlAttributes } from './attributes';

import styles from './SegmentNode.module.scss';

export const SegmentNode = Node.create({
  name: 'segment',
  group: 'block',
  content: '(slideBlock | carousel)+',
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      id: { isRequired: true, rendered: false },
      label: { isRequired: true, rendered: false },
      showLabel: { default: false, rendered: false },
      isInitial: { default: false, rendered: false },
      effectIds: { default: [], rendered: false },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'section[data-type="segment"]',
        getAttrs(element) {
          try {
            return readSegmentHtmlAttributes(element);
          } catch {
          // Clipboard guards report the error from the original HTML.
            return false;
          }
        },
      },
    ];
  },

  renderHTML({ node }) {
    const {
      id,
      label,
      showLabel,
      isInitial,
      effectIds,
    } = node.attrs;

    return [
      'section',
      {
        class: styles.Segment,
        'data-type': 'segment',
        'data-segment-id': id,
        'data-segment-label': label,
        'data-segment-show-label': String(showLabel),
        'data-segment-initial': String(isInitial),
        'data-segment-effects': JSON.stringify(effectIds),
        'aria-label': label,
      },
      0,
    ];
  },
});
