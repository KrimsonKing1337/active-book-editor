import fs from 'node:fs/promises';
import path from 'node:path';

import type { JSONContent } from '@tiptap/core';

import { inspectBrowserArchive } from '../components/custom/browser';
import type { compileBook } from '../bookPreparation';
import { customVisualDefinitionId, getVisualComponentId } from '../visualEffects';

type Compilation = ReturnType<typeof compileBook>;

const collectContentLibraries = (node: JSONContent, libraries: Map<string, string>) => {
  if (node.type === 'coreComponent' && typeof node.attrs?.package === 'string') {
    const packageName = node.attrs.package;
    libraries.set(packageName, `content component "${node.attrs.name}"`);
  }

  for (const child of node.content ?? []) {
    collectContentLibraries(child, libraries);
  }
};

export const prepareLibraries = async ({
  projectRoot,
  tempRoot,
  compilation,
}: {
  projectRoot: string;
  tempRoot: string;
  compilation: Compilation;
}): Promise<void> => {
  let declared: Record<string, string> = {};

  try {
    const content = await fs.readFile(path.join(projectRoot, 'package.json'), 'utf8');
    declared = JSON.parse(content).dependencies ?? {};
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') {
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

  for (const [packageName, field] of libraries) {
    const specifier = Object.hasOwn(declared, packageName) && declared[packageName];
    const match = typeof specifier === 'string' && /^file:\.\/dependencies\/([^/\\]+\.tgz)$/i.exec(specifier);

    if (!match || !specifier.startsWith('file:./dependencies/')) {
      throw new Error(`${field}: missing local TGZ dependency "${packageName}"`);
    }

    const filename = match[1];
    const archivePath = path.join(projectRoot, 'dependencies', filename);

    try {
      const buffer = await fs.readFile(archivePath);
      const archive = await inspectBrowserArchive(new Blob([Uint8Array.from(buffer)]));

      if (archive.packageName !== packageName) {
        throw new Error(`expected the archive for "${packageName}", received "${archive.packageName}"`);
      }

      for (const [name, visual] of Object.entries(archive.manifest.visualEffects ?? {})) {
        definitions.add(customVisualDefinitionId(visual.category, `${packageName}/${name}`));
      }

      await fs.mkdir(destination, { recursive: true });
      await fs.writeFile(path.join(destination, filename), buffer);
    } catch (cause) {
      let details = String(cause);

      if (cause instanceof Error) {
        details = cause.message;
      }

      throw new Error(`${field}: invalid TGZ dependency "${packageName}": ${details}`, { cause });
    }

    published[packageName] = specifier;
  }

  for (const { definitionId, field } of compilation.definitions) {
    if (!definitions.has(definitionId)) {
      throw new Error(`${field}: missing visual definition "${definitionId}" in TGZ`);
    }
  }

  const customComponents = JSON.stringify({ dependencies: published }, null, 2);
  await fs.writeFile(path.join(tempRoot, 'custom-components.json'), `${customComponents}\n`);
};
