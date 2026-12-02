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

import { READER_ENDPOINT, READER_INVALIDATED_EVENT } from './constants';
import { createReaderPreview } from './readerPreview';

type BuildPluginParams = {
  repoRoot: string;
};

type BuildRequestParams = {
  req: IncomingMessage;
  res: ServerResponse;
  repoRoot: string;
};

type PublishedBuild = BuildResult & {
  readerPath: string;
};

type PublishBuild = (sessionId: string) => Promise<PublishedBuild | null>;

type Data = {
  res: ServerResponse;
  statusCode: number;
  payload: unknown;
};

const sendJson = ({
  res,
  statusCode,
  payload,
}: Data): void => {
  res.statusCode = statusCode;
  res.setHeader('content-type', 'application/json');

  const body = JSON.stringify(payload);

  res.end(body);
};

type Error = {
  res: ServerResponse;
  statusCode: number;
  message: string;
};

const sendError = ({
  res,
  statusCode,
  message,
}: Error): void => {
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
  publishBuild: PublishBuild): Promise<void> => {
  const { req, res } = request;

  if (req.method !== 'POST') {
    sendError({
      res,
      statusCode: 405,
      message: 'Method Not Allowed',
    });

    return;
  }

  const sessionId = getQuery(req).get('sessionId');

  if (!sessionId) {
    sendError({
      res,
      statusCode: 400,
      message: 'Missing sessionId',
    });

    return;
  }

  const result = await publishBuild(sessionId);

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

      const message = error instanceof Error
        ? error.stack ?? error.message
        : String(error);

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

      const preview = createReaderPreview(outputRoot, (buildId) => {
        server.ws.send(READER_INVALIDATED_EVENT, buildId);
      });

      let isBuilding = false;

      const publishBuild: PublishBuild = async (sessionId) => {
        if (isBuilding) {
          return null;
        }

        isBuilding = true;

        try {
          preview.invalidate();

          let result: BuildResult;

          try {
            const output = fs.lstatSync(outputRoot, { throwIfNoEntry: false });
            const isDirectory = output?.isDirectory();

            if (output && !isDirectory) {
              throw new Error('Путь результата сборки dist-book должен быть каталогом');
            }

            result = await completeBuildSession(repoRoot, sessionId);
          } finally {
            await removeBuildSession(repoRoot, sessionId);
          }

          const readerPath = await preview.publish(sessionId);

          return {
            ...result,
            readerPath,
          };
        } finally {
          isBuilding = false;
        }
      };

      server.middlewares.use(READER_ENDPOINT, withErrorHandling(preview.serve));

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
          return handleCompleteRequest({ req, res }, publishBuild);
        }),
      );
    },
  };
}
