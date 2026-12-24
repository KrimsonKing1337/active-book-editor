import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { expect, test } from 'vitest';

import { compileBook } from '../bookPreparation';

import { prepareLibraries } from './libraries';

const id = 'e3251bb3-0c8a-4589-9980-fa208f9a8ece';
const name = 'Тестовый дым';

const book = (definitionId: string, pageIds: string[]) => ({
  type: 'book',
  textPresets: [],
  effectFolders: [],
  pages: [{ id: 'page', document: { type: 'doc', content: [{ type: 'paragraph' }] } }],
  effects: [
    {
      kind: 'visual',
      id,
      name,
      pageIds,
      options: {
        definitionId,
        placement: { region: 'storyViewport' },
        depth: { plane: 'aboveNarrative' },
        params: { custom: { path: 'assets/left-to-the-plugin.png' } },
      },
    },
  ],
});

test('checks assigned TGZ definitions using the manifest and skips unreferenced dependencies', async () => {
  const projectRoot = await mkdtemp(path.join(tmpdir(), 'active-book-definition-'));
  const tempRoot = path.join(projectRoot, 'runtime');
  const dependency = 'fixture-parts';
  const archive = ' fixture.TGZ';
  const source = new URL('../../../../tests/fixtures/multipage-book/dependencies/fixture-parts.tgz', import.meta.url);
  const dependencies = { [dependency]: `file:./dependencies/${archive}`, unused: 'file:./dependencies/missing.tgz' };

  try {
    await mkdir(tempRoot);
    await mkdir(path.join(projectRoot, 'dependencies'));
    await writeFile(path.join(projectRoot, 'package.json'), JSON.stringify({ dependencies }));
    const compilation = compileBook(book('custom.frame/fixture-parts/Native', ['page']));

    expect(compilation.assets.size).toBe(0);
    await expect(prepareLibraries({
      projectRoot,
      tempRoot,
      compilation,
    }))
      .rejects.toThrow(new RegExp(`${name}.*${id}.*definitionId.*invalid TGZ`));
    await copyFile(source, path.join(projectRoot, 'dependencies', archive));
    await prepareLibraries({
      projectRoot,
      tempRoot,
      compilation,
    });

    const saved = await readFile(path.join(tempRoot, 'custom-components.json'), 'utf8');
    expect(JSON.parse(saved).dependencies).toEqual({ [dependency]: dependencies[dependency] });

    const missing = compileBook(book('custom.frame/fixture-parts/Missing', ['page']));
    await expect(prepareLibraries({
      projectRoot,
      tempRoot,
      compilation: missing,
    }))
      .rejects.toThrow(/missing visual definition/);

    const unassigned = compileBook(book('custom.frame/unused/Missing', []));
    await prepareLibraries({
      projectRoot,
      tempRoot,
      compilation: unassigned,
    });
    const empty = await readFile(path.join(tempRoot, 'custom-components.json'), 'utf8');
    expect(JSON.parse(empty).dependencies).toEqual({});
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
});
