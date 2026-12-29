import type {
  Editor,
  Range,
  RawCommands,
} from '@tiptap/core';

import { commands, Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

import { documentReplacement } from '@components/StoryWindows/windowNodes';

import {
  clipboardGuards,
  createDocumentValidator,
  reportContentError,
  validateInput,
  readInsertionContext,
} from './utils';

import type { EffectReferenceValidators } from './utils/validateDocument';

const referenceValidators = new WeakMap<Editor, EffectReferenceValidators>();

export const setEffectReferenceValidators = (editor: Editor, validate?: EffectReferenceValidators): void => {
  if (validate) {
    referenceValidators.set(editor, validate);
  } else {
    referenceValidators.delete(editor);
  }
};

export const contentValidationKey = new PluginKey('contentValidation');

// Validate the source before ProseMirror fitting can lift or discard forbidden containers.
export const ContentValidation = Extension.create({
  name: 'contentValidation',

  addCommands() {
    const insertContentAt: RawCommands['insertContentAt'] = (...args) => {
      return (props) => {
        const [
          position,
          content,
          options,
        ] = args;

        let range: Range;

        if (typeof position === 'number') {
          range = { from: position, to: position };
        } else {
          range = position;
        }

        try {
          const context = readInsertionContext(props.tr.doc, range);

          validateInput(content, context);

          const command = commands.insertContentAt(position, content, {
            ...options,
            errorOnInvalidContent: true,
          });

          return command(props);
        } catch (error) {
          if (props.dispatch) {
            reportContentError(props.editor, error);
          }

          return false;
        }
      };
    };

    const setContent: RawCommands['setContent'] = (content, options) => {
      return (props) => {
        try {
          validateInput(content, { insideSlide: false, allowSegment: true });

          const command = commands.setContent(content, {
            ...options,
            errorOnInvalidContent: true,
          });

          const replaced = command(props);

          if (replaced) {
            props.tr.setMeta(documentReplacement, true);
          }

          return replaced;
        } catch (error) {
          if (props.dispatch) {
            reportContentError(props.editor, error);
          }

          return false;
        }
      };
    };

    return { insertContentAt, setContent };
  },

  addProseMirrorPlugins() {
    const editor = this.editor;

    const validateDocument = createDocumentValidator({
      onAudioAction: (action, path) => referenceValidators.get(editor)?.onAudioAction?.(action, path),
      onSegmentEffect: (id, path) => referenceValidators.get(editor)?.onSegmentEffect?.(id, path),
    });

    return [
      new Plugin({
        key: contentValidationKey,

        filterTransaction(transaction, state) {
          if (!transaction.docChanged) {
            return true;
          }

          try {
            validateDocument(transaction.doc, state.doc);

            return true;
          } catch (error) {
            reportContentError(editor, error);

            return false;
          }
        },

        props: clipboardGuards(editor),
      }),
    ];
  },
});
