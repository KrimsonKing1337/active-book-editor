import fs from 'node:fs/promises';
import path from 'node:path';

import { build } from 'vite';

import { createViteConfig } from './vite.config';
import { type BuildWarning, compileBook } from '../bookPreparation';
import { prepareLibraries } from './libraries';
import { contentAssetPaths } from '../bookPreparation/contentAssets';

type BuildBookParams = {
  projectRoot: string;
  repoRoot: string;
  outDir?: string;
};

const getPathExists = async (targetPath: string): Promise<boolean> => {
  try {
    await fs.access(targetPath);

    return true;
  } catch {
    return false;
  }
};

type PrepareRuntimeParams = {
  projectRoot: string;
  runtimeRoot: string;
  tempRoot: string;
};

const prepareRuntime = async ({
  projectRoot,
  runtimeRoot,
  tempRoot,
}: PrepareRuntimeParams): Promise<BuildWarning[]> => {
  await fs.cp(runtimeRoot, tempRoot, { recursive: true });

  const bookJsonSource = path.join(projectRoot, 'book.json');
  const bookJsonTarget = path.join(tempRoot, 'book.json');

  const bookJsonContent = await fs.readFile(bookJsonSource, 'utf8');
  const projectDocument: unknown = JSON.parse(bookJsonContent);

  const compilation = compileBook(projectDocument);
  const {
    document,
    warnings,
    assets,
  } = compilation;

  for (const assetPath of contentAssetPaths(document)) {
    if (!assets.has(assetPath)) {
      assets.set(assetPath, 'page content');
    }
  }

  for (const [assetPath, field] of assets) {
    try {
      const file = await fs.stat(path.join(projectRoot, assetPath));

      if (!file.isFile()) {
        throw new Error('expected a file');
      }
    } catch (cause) {
      throw new Error(`${field}: Медиафайл отсутствует или недоступен: ${assetPath}`, { cause });
    }
  }

  const buildDocumentJsonString = JSON.stringify(document, null, 2);
  await fs.writeFile(bookJsonTarget, `${buildDocumentJsonString}\n`);

  await prepareLibraries({
    projectRoot,
    tempRoot,
    compilation,
  });

  const assetsSource = path.join(projectRoot, 'assets');
  const hasAssets = await getPathExists(assetsSource);

  if (!hasAssets) {
    return warnings;
  }

  const assetsTarget = path.join(tempRoot, 'public', 'assets');

  await fs.mkdir(path.dirname(assetsTarget), { recursive: true });
  await fs.cp(assetsSource, assetsTarget, { recursive: true });

  return warnings;
};

export type BuildResult = {
  outDir: string;
  warnings: BuildWarning[];
};

export const buildBook = async ({
  projectRoot,
  repoRoot,
  outDir,
}: BuildBookParams): Promise<BuildResult> => {
  const tempRoot = path.resolve(repoRoot, 'apps/.active-book-temp');
  const runtimeRoot = path.resolve(repoRoot, 'apps/book-runtime');
  const outDirSafe = outDir ?? path.join(repoRoot, 'dist-book');

  try {
    await fs.rm(tempRoot, {
      recursive: true,
      force: true,
    });

    const warnings = await prepareRuntime({
      projectRoot,
      runtimeRoot,
      tempRoot,
    });

    const viteConfig = {
      root: tempRoot,
      repoRoot,
      outDir: outDirSafe,
    };

    await build(createViteConfig(viteConfig));

    return { outDir: outDirSafe, warnings };
  } finally {
    await fs.rm(tempRoot, {
      recursive: true,
      force: true,
    });
  }

};
