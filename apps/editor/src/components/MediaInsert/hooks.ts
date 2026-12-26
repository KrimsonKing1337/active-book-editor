import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { Editor } from '@tiptap/core';

import type { BookProject } from '@project/@types';
import type { ProjectFileHandle } from '@project/@types/fileSystemAccess';

import { isAbortError } from '@project/errors';

import type { MediaKind } from '../MediaNode/utils';

import {
  assertMediaFile,
  hasFilePicker,
  mediaFormats,
} from './utils';

type MediaImportOptions = {
  editor: Editor | null;
  project: BookProject | null;
  scope: string;
};

type ImportSource = {
  kind: MediaKind;
  file: File;
  handle?: ProjectFileHandle;
};

export const useMediaImport = (options: MediaImportOptions) => {
  const [isImporting, setImporting] = useState(false);
  const [error, setError] = useState('');

  const current = useRef<MediaImportOptions | null>(options);

  const {
    editor,
    project,
    scope,
  } = options;

  useLayoutEffect(() => {
    current.current = {
      editor,
      project,
      scope,
    };

    setImporting(false);
    setError('');

    return () => {
      current.current = null;
    };
  }, [
    editor,
    project,
    scope,
  ]);

  const isCurrent = (owner: MediaImportOptions): boolean => {
    const active = current.current;

    if (!active || owner.editor?.isDestroyed) {
      return false;
    }

    const editorIsEqual = active.editor === owner.editor;
    const projectIsEqual = active.project === owner.project;
    const scopeIsEqual = active.scope === owner.scope;

    return editorIsEqual && projectIsEqual && scopeIsEqual;
  };

  const importFile = async (source: ImportSource, owner = options) => {
    if (!owner.project || !owner.editor || !isCurrent(owner)) {
      return;
    }

    setImporting(true);
    setError('');

    try {
      assertMediaFile(source.file, source.kind);

      const src = await owner.project.storage.importAssetFile(source.file, source.handle);

      if (isCurrent(owner)) {
        const content = {
          type: source.kind,
          attrs: { src },
        };

        const chain = owner.editor.chain().focus().insertContent(content);

        const chainedContent = chain.command(({ commands }) => {
          // An atom at a block edge needs a caret paragraph; within text it is already available.
          commands.createParagraphNear();

          return true;
        });

        const inserted = chainedContent.run();

        if (!inserted) {
          throw new Error('Не удалось вставить медиа в выбранное место документа');
        }
      }
    } catch (cause) {
      if (isCurrent(owner)) {
        let errorMessage = 'Не удалось импортировать медиа';

        if (cause instanceof Error) {
          errorMessage = cause.message;
        }

        setError(errorMessage);
      }
    } finally {
      if (isCurrent(owner)) {
        setImporting(false);
      }
    }
  };

  const chooseFile = async (kind: MediaKind): Promise<boolean> => {
    if (!hasFilePicker(window)) {
      return false;
    }

    const owner = options;

    setImporting(true);
    setError('');

    try {
      const [handle] = await window.showOpenFilePicker({
        id: `active-book-content-${kind}`,
        types: [{ description: 'Медиа', accept: mediaFormats[kind] }],
      });

      if (handle) {
        const file = await handle.getFile();

        await importFile({
          kind,
          file,
          handle,
        }, owner);
      }
    } catch (cause) {
      if (!isAbortError(cause) && isCurrent(owner)) {
        let errorMessage = 'Не удалось выбрать файл';

        if (cause instanceof Error) {
          errorMessage = cause.message;
        }

        setError(errorMessage);
      }
    } finally {
      if (isCurrent(owner)) {
        setImporting(false);
      }
    }

    return true;
  };

  return {
    isImporting,
    error,
    importFile,
    chooseFile,
  };
};
