import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

import { type BuildResult, buildBook } from '../build/build';

import { BUILD_ROOT_NAME } from './constants';

const activeBuildSessions = new Set<string>();

const getSessionRoot = (repoRoot: string, sessionId: string): string => {
  return path.join(repoRoot, BUILD_ROOT_NAME, sessionId);
};

const getActiveSessionRoot = (repoRoot: string, sessionId: string): string => {
  const sessionIsActive = activeBuildSessions.has(sessionId);

  if (!sessionIsActive) {
    throw new Error('Unknown build session');
  }

  return getSessionRoot(repoRoot, sessionId);
};

export const createBuildSession = async (repoRoot: string): Promise<string> => {
  const sessionId = randomUUID();
  const sessionRoot = getSessionRoot(repoRoot, sessionId);

  await fs.mkdir(sessionRoot, { recursive: true });

  activeBuildSessions.add(sessionId);

  return sessionId;
};

export const removeBuildSession = async (
  repoRoot: string,
  sessionId: string): Promise<void> => {
  if (!activeBuildSessions.has(sessionId)) {
    return;
  }

  const sessionRoot = getSessionRoot(repoRoot, sessionId);

  try {
    await fs.rm(sessionRoot, {
      recursive: true,
      force: true,
    });
  } finally {
    activeBuildSessions.delete(sessionId);
  }
};

type GetBuildSessionFilePathArgs = {
  repoRoot: string;
  sessionId: string;
  relativePath: string;
};

export const getBuildSessionFilePath = ({
  repoRoot,
  sessionId,
  relativePath,
}: GetBuildSessionFilePathArgs): string => {
  const sessionRoot = getActiveSessionRoot(repoRoot, sessionId);

  const normalizedPath = relativePath.replaceAll('\\', '/');
  const safePath = path.posix.normalize(normalizedPath);

  const hasParentDirectory = normalizedPath.split('/').includes('..');
  const isAbsolutePath = path.posix.isAbsolute(safePath);

  if (hasParentDirectory || isAbsolutePath) {
    throw new Error('Invalid project file path');
  }

  const isProjectManifest = safePath === 'book.json' || safePath === 'package.json';
  const isAsset = safePath.startsWith('assets/');

  const isDependencyArchive = safePath.startsWith('dependencies/')
    && safePath.toLowerCase().endsWith('.tgz');

  const isAllowedFile = isProjectManifest || isAsset || isDependencyArchive;

  if (!isAllowedFile) {
    throw new Error('Invalid project file path');
  }

  return path.join(sessionRoot, ...safePath.split('/'));
};

export const completeBuildSession = async (
  repoRoot: string,
  sessionId: string): Promise<BuildResult> => {
  const sessionRoot = getActiveSessionRoot(repoRoot, sessionId);
  const bookJsonPath = path.join(sessionRoot, 'book.json');

  await fs.access(bookJsonPath);

  return buildBook({
    projectRoot: sessionRoot,
    repoRoot,
  });
};
