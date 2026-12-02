import type { BigIntStats } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';

export type OutputFile = {
  relativePath: string;
  stats: BigIntStats;
};

export const findOutputFile = async (
  root: string,
  relativePath: string,
): Promise<OutputFile | null> => {
  try {
    const rootPath = await fs.realpath(root);

    if (rootPath !== root) {
      return null;
    }

    const segments = relativePath.split('/');

    const hasInvalidSegment = segments.some((segmentCur) => {
      if (!segmentCur) {
        return true;
      }

      if (segmentCur === '.' || segmentCur === '..') {
        return true;
      }

      return /[\\\0]/.test(segmentCur);
    });

    if (hasInvalidSegment) {
      return null;
    }

    const filename = path.resolve(root, ...segments);
    const realFilename = await fs.realpath(filename);
    const resolved = path.relative(root, realFilename);
    const startsWithSlash = resolved.startsWith(`..${path.sep}`);

    if (path.isAbsolute(resolved)) {
      return null;
    }

    if (resolved === '..' || startsWithSlash) {
      return null;
    }

    const stats = await fs.stat(realFilename, { bigint: true });

    if (stats.isFile()) {
      return { relativePath: resolved, stats };
    }
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error)) {
      throw error;
    }

    const missing = [
      'ENOENT',
      'ENOTDIR',
      'ELOOP',
      'ENAMETOOLONG',
      'EACCES',
      'EPERM',
    ];

    if (!missing.some((code) => code === error.code)) {
      throw error;
    }
  }

  return null;
};

export const isSameEntry = (file: OutputFile, saved: OutputFile): boolean => {
  return file.relativePath === saved.relativePath
    && file.stats.dev === saved.stats.dev
    && file.stats.ino === saved.stats.ino
    && file.stats.ctimeNs === saved.stats.ctimeNs;
};
