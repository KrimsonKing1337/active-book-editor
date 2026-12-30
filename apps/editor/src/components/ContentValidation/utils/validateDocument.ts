import { type Node, Fragment } from '@tiptap/pm/model';

import { assertContentDocument } from '@active-book/book-builder/content';

type DocumentOptions = Exclude<Parameters<typeof assertContentDocument>[1], string | undefined>;

export type EffectReferenceValidators = Pick<DocumentOptions, 'onAudioAction' | 'onSegmentEffect'>;

const hasPageWideBindings = (doc: Node) => {
  const hasSegment = doc.content.content.some((nodeCur) => {
    return nodeCur.type.name === 'segment';
  });

  return doc.lastChild?.type.name === 'storyWindow' || hasSegment;
};

export const createDocumentValidator = (validators?: EffectReferenceValidators) => {
  // Only accepted document identities are trusted. No node/JSON copies are cached.
  const checked = new WeakSet<Node>();

  return (doc: Node, previous?: Node): void => {
    let candidate = doc;

    const isPreviousChecked = previous !== undefined && checked.has(previous);

    const canValidateIncrementally = isPreviousChecked
      && !hasPageWideBindings(previous)
      && !hasPageWideBindings(doc);

    if (canValidateIncrementally) {
      const start = previous.content.findDiffStart(doc.content);
      const changed: Node[] = [];

      if (start !== null) {
        const end = previous.content.findDiffEnd(doc.content);

        const endPoint = Math.max(start + 1, end?.b ?? start);
        const to = Math.min(doc.content.size, endPoint);

        // Include whole top-level blocks, even when a diff begins inside text.
        doc.nodesBetween(start, to, (node) => {
          changed.push(node);

          return false;
        });
      }

      // A complete replacement needs the original full validation, without a projection.
      if (changed.length < doc.childCount) {
        if (!doc.type.validContent(doc.content)) {
          doc.check();
        }

        let content = Fragment.from(changed);

        // Keep root type/attrs/marks checks on document-only attribute changes.
        if (changed.length === 0 && doc.firstChild) {
          content = Fragment.from(doc.firstChild);
        }

        // This is only a validation projection of changed blocks, not a new
        // authoritative document. On errors, validate the original doc in full.
        candidate = doc.copy(content);

        const action = doc.type.schema.marks.textAction;
        const hasMark = candidate.rangeHasMark(0, candidate.content.size, action);
        const hasTextAction = action && hasMark;

        // A pasted phrase can conflict with an action ID in an unchanged block.
        if (hasTextAction) {
          candidate = doc;
        }
      }
    }

    try {
      candidate.check();

      assertContentDocument(candidate.toJSON(), {
        path: 'document',
        ...validators,
      });
    } catch (error) {
      if (candidate === doc) {
        throw error;
      }

      // Fall back to the complete document for original diagnostic paths and any
      // schema constraint that needs the full sequence of top-level children.
      doc.check();

      assertContentDocument(doc.toJSON(), {
        path: 'document',
        ...validators,
      });
    }

    // Rejected transactions must never become a trusted diff base.
    checked.add(doc);
  };
};
