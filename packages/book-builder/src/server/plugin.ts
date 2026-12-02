import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import path from 'node:path';

import type { Plugin } from 'vite';

import type { BuildResult } from '../build/build';

import {
  completeBuildSession,
  createBuildSession,
  getBuildSessionFilePath,
  removeBuildSession,
} from './buildSession';

import { createReaderPreview } from './readerPreview';

type BuildPluginParams = {
  repoRoot: string;
};

type BuildRequestParams = {
  req: IncomingMessage;
  res: ServerResponse;
  repoRoot: string;
};

type CompletedBuild = BuildResult & {
  readerUrl?: string;
};

type CompleteBuild = (sessionId: string, openPreview: boolean) => Promise<CompletedBuild | null>;

type JsonResponse = {
  res: ServerResponse;
  statusCode: number;
  payload: unknown;
};

const sendJson = ({
  res,
  statusCode,
  payload,
}: JsonResponse): void => {
  res.statusCode = statusCode;
  res.setHeader('content-type', 'application/json');

  const body = JSON.stringify(payload);

  res.end(body);
};

type ErrorResponse = {
  res: ServerResponse;
  statusCode: number;
  message: string;
};

const sendError = ({
  res,
  statusCode,
  message,
}: ErrorResponse): void => {
  const payload = {
    ok: false,
    error: message,
  };

  sendJson({
    res,
    statusCode,
    payload,
  });
};

const getQuery = (req: IncomingMessage): URLSearchParams => {
  const urlPath = req.url ?? '/';
  const url = new URL(urlPath, 'http://localhost');

  return url.searchParams;
};

const uploadProjectFile = async (
  req: IncomingMessage,
  repoRoot: string,
): Promise<void> => {
  const query = getQuery(req);
  const sessionId = query.get('sessionId');
  const filePath = query.get('path');

  if (!sessionId || !filePath) {
    throw new Error('Missing build file parameters');
  }

  const targetPath = getBuildSessionFilePath({
    repoRoot,
    sessionId,
    relativePath: filePath,
  });

  await fsPromises.mkdir(path.dirname(targetPath), {
    recursive: true,
  });

  const writeStream = fs.createWriteStream(targetPath);

  await pipeline(req, writeStream);
};

const handleSessionRequest = async ({
  req,
  res,
  repoRoot,
}: BuildRequestParams): Promise<void> => {
  if (req.method === 'POST') {
    const sessionId = await createBuildSession(repoRoot);

    sendJson({
      res,
      statusCode: 200,
      payload: {
        ok: true,
        sessionId,
      },
    });

    return;
  }

  if (req.method === 'DELETE') {
    const sessionId = getQuery(req).get('sessionId');

    if (!sessionId) {
      sendError({
        res,
        statusCode: 400,
        message: 'Missing sessionId',
      });

      return;
    }

    await removeBuildSession(repoRoot, sessionId);
    sendJson({
      res,
      statusCode: 200,
      payload: { ok: true },
    });

    return;
  }

  sendError({
    res,
    statusCode: 405,
    message: 'Method Not Allowed',
  });
};

const handleFileRequest = async ({
  req,
  res,
  repoRoot,
}: BuildRequestParams): Promise<void> => {
  if (req.method !== 'PUT') {
    sendError({
      res,
      statusCode: 405,
      message: 'Method Not Allowed',
    });

    return;
  }

  await uploadProjectFile(req, repoRoot);

  sendJson({
    res,
    statusCode: 200,
    payload: { ok: true },
  });
};

type CompleteRequest = Pick<BuildRequestParams, 'req' | 'res'>;

const handleCompleteRequest = async (
  request: CompleteRequest,
  completeBuild: CompleteBuild,
): Promise<void> => {
  const { req, res } = request;

  if (req.method !== 'POST') {
    sendError({
      res,
      statusCode: 405,
      message: 'Method Not Allowed',
    });

    return;
  }

  const query = getQuery(req);
  const sessionId = query.get('sessionId');

  if (!sessionId) {
    sendError({
      res,
      statusCode: 400,
      message: 'Missing sessionId',
    });

    return;
  }

  const openPreview = query.get('preview') === '1';
  const result = await completeBuild(sessionId, openPreview);

  if (!result) {
    sendError({
      res,
      statusCode: 409,
      message: 'Уже выполняется сборка книги',
    });

    return;
  }

  const payload = {
    ok: true,
    ...result,
  };

  sendJson({
    res,
    statusCode: 200,
    payload,
  });
};

const withErrorHandling = (
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
) => {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    try {
      await handler(req, res);
    } catch (error) {
      console.error('[book-builder]', error);

      let message: string;

      if (error instanceof Error) {
        message = error.stack ?? error.message;
      } else {
        message = String(error);
      }

      sendError({
        res,
        statusCode: 500,
        message,
      });
    }
  };
};

export function bookBuildPlugin({ repoRoot }: BuildPluginParams): Plugin {
  return {
    name: 'active-book-build-endpoint',

    configureServer(server) {
      const outputRoot = path.join(fs.realpathSync(repoRoot), 'dist-book');

      const reader = createReaderPreview(outputRoot);

      server.httpServer?.once('close', () => {
        void reader.close();
      });

      let isBuilding = false;

      const buildAndRemoveSession = async (sessionId: string): Promise<BuildResult> => {
        try {
          const output = fs.lstatSync(outputRoot, { throwIfNoEntry: false });

          if (output && !output.isDirectory()) {
            throw new Error('Путь результата сборки dist-book должен быть каталогом');
          }

          return await completeBuildSession(repoRoot, sessionId);
        } finally {
          await removeBuildSession(repoRoot, sessionId);
        }
      };

      const completeBuild: CompleteBuild = async (sessionId, openPreview) => {
        if (isBuilding) {
          return null;
        }

        isBuilding = true;
        reader.setAvailable(false);

        try {
          const result = await buildAndRemoveSession(sessionId);

          if (openPreview) {
            const readerUrl = await reader.open();

            return { ...result, readerUrl };
          }

          await reader.restore();

          return result;
        } finally {
          isBuilding = false;
        }
      };

      server.middlewares.use(
        '/__active-book/build/session',
        withErrorHandling((req, res) => {
          return handleSessionRequest({
            req,
            res,
            repoRoot,
          });
        }),
      );

      server.middlewares.use(
        '/__active-book/build/file',
        withErrorHandling((req, res) => {
          return handleFileRequest({
            req,
            res,
            repoRoot,
          });
        }),
      );

      server.middlewares.use(
        '/__active-book/build/complete',
        withErrorHandling((req, res) => {
          return handleCompleteRequest({ req, res }, completeBuild);
        }),
      );
    },
  };
}
