import fs from 'node:fs/promises';
import path from 'node:path';

import type { JSONContent } from '@tiptap/core';

import type { CompileBookReturns } from '../bookPreparation';

// The server must not load the React runtime re-exported by components/custom.
import { inspectBrowserArchive } from '../components/custom/browser';
import { customVisualDefinitionId, getVisualComponentId } from '../visualEffects';

const collectContentLibraries = (node: JSONContent, libraries: Map<string, string>) => {
  if (node.type === 'coreComponent' && typeof node.attrs?.package === 'string') {
    const packageName = node.attrs.package;

    libraries.set(packageName, `content component "${node.attrs.name}"`);
  }

  for (const childCur of node.content ?? []) {
    collectContentLibraries(childCur, libraries);
  }
};

type PrepareLibrariesOptions = {
  projectRoot: string;
  tempRoot: string;
  compilation: CompileBookReturns;
};

const localArchivePattern = /^file:\.\/dependencies\/([^/\\]+\.tgz)$/i;

export const prepareLibraries = async ({
  projectRoot,
  tempRoot,
  compilation,
}: PrepareLibrariesOptions): Promise<void> => {
  let declared: Record<string, string> = {};

  try {
    const packageJsonPath = path.join(projectRoot, 'package.json');
    const content = await fs.readFile(packageJsonPath, 'utf8');

    declared = JSON.parse(content).dependencies ?? {};
  } catch (error) {
    const isMissingManifest = error instanceof Error && 'code' in error;

    if (!isMissingManifest || error.code !== 'ENOENT') {
      throw error;
    }
  }

  const libraries = new Map<string, string>();

  for (const { document } of compilation.document.pages) {
    collectContentLibraries(document, libraries);
  }

  for (const { definitionId, field } of compilation.definitions) {
    const component = getVisualComponentId(definitionId);

    if (component) {
      const packageName = component.slice(0, component.lastIndexOf('/'));

      libraries.set(packageName, field);
    }
  }

  const published: Record<string, string> = Object.create(null);
  const definitions = new Set<string>();

  const destination = path.join(tempRoot, 'public', 'dependencies');

  for (const [packageNameCur, fieldCur] of libraries) {
    const specifier = Object.hasOwn(declared, packageNameCur) && declared[packageNameCur];
    const dependencyError = `${fieldCur}: missing local TGZ dependency "${packageNameCur}"`;

    if (typeof specifier !== 'string') {
      throw new Error(dependencyError);
    }

    const match = localArchivePattern.exec(specifier);
    const hasLocalPrefix = specifier.startsWith('file:./dependencies/');

    if (!match || !hasLocalPrefix) {
      throw new Error(dependencyError);
    }

    const filename = match[1];
    const archivePath = path.join(projectRoot, 'dependencies', filename);

    try {
      const buffer = await fs.readFile(archivePath);
      const blob = new Blob([Uint8Array.from(buffer)]);
      const archive = await inspectBrowserArchive(blob);

      if (archive.packageName !== packageNameCur) {
        throw new Error(`expected the archive for "${packageNameCur}", received "${archive.packageName}"`);
      }

      for (const [nameCur, visualCur] of Object.entries(archive.manifest.visualEffects ?? {})) {
        const id = `${packageNameCur}/${nameCur}`;
        const definitionId = customVisualDefinitionId(visualCur.category, id);

        definitions.add(definitionId);
      }

      await fs.mkdir(destination, { recursive: true });
      await fs.writeFile(path.join(destination, filename), buffer);
    } catch (cause) {
      let details = String(cause);

      if (cause instanceof Error) {
        details = cause.message;
      }

      throw new Error(`${fieldCur}: invalid TGZ dependency "${packageNameCur}": ${details}`, { cause });
    }

    published[packageNameCur] = specifier;
  }

  for (const definitionCur of compilation.definitions) {
    const { definitionId, field } = definitionCur;

    if (!definitions.has(definitionId)) {
      throw new Error(`${field}: missing visual definition "${definitionId}" in TGZ`);
    }
  }

  const customComponents = JSON.stringify({ dependencies: published }, null, 2);

  await fs.writeFile(path.join(tempRoot, 'custom-components.json'), `${customComponents}\n`);
};
