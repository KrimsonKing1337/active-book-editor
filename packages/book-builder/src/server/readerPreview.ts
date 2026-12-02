import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

import send from 'send';

import { READER_ENDPOINT } from './constants';

import {
  type OutputFile,
  findOutputFile,
  isSameEntry,
} from './readerOutput';

export type RequestedFile = {
  buildId: string;
  filename: string
};

const getRequestedFile = (url: string): RequestedFile | null => {
  const [pathname] = url.split('?', 1);
  const pathParts = /^\/([^/]+)\/(.*)$/.exec(pathname);

  if (!pathParts) {
    return null;
  }

  const [
    _,
    buildId,
    encodedFilename,
  ] = pathParts;

  try {
    const filename = decodeURIComponent(encodedFilename || 'index.html');

    return { buildId, filename };
  } catch {
    return null;
  }
};

type ReaderPreviewPublished = {
  buildId: string;
  entry: OutputFile
};

export const createReaderPreview = (root: string, onInvalidated: (buildId: string) => void) => {
  const responses = new Set<ServerResponse>();
  let published: ReaderPreviewPublished | null = null;

  const invalidate = (): void => {
    const previous = published;

    published = null;

    for (const responseCur of responses) {
      responseCur.destroy();
    }

    if (previous) {
      onInvalidated(previous.buildId);
    }
  };

  const publish = async (buildId: string): Promise<string> => {
    const entry = await findOutputFile(root, 'index.html');

    if (!entry) {
      throw new Error('В результате сборки отсутствует index.html');
    }

    published = { buildId, entry };

    return `${READER_ENDPOINT}/${buildId}/`;
  };

  const serve = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();

      return;
    }

    const requested = getRequestedFile(req.url ?? '/');
    const build = published;

    if (!requested || requested.buildId !== build?.buildId) {
      res.writeHead(404).end();

      return;
    }

    const entry = await findOutputFile(root, 'index.html');

    if (build !== published) {
      res.writeHead(404).end();

      return;
    }

    const isEntryAvailable = entry && isSameEntry(entry, build.entry);

    if (!isEntryAvailable) {
      invalidate();

      res.writeHead(404).end();

      return;
    }

    let file: OutputFile | null = entry;

    if (requested.filename !== 'index.html') {
      file = await findOutputFile(root, requested.filename);
    }

    if (!file || build !== published) {
      res.writeHead(404).end();

      return;
    }

    const encodedPath = file.relativePath
      .split(path.sep)
      .map(encodeURIComponent)
      .join('/');

    responses.add(res);

    res.once('close', () => {
      responses.delete(res);
    });

    type Error = {
      statusCode: number;
      headers?: Record<string, string>;
    };

    const errorHandler = (error: Error) => {
      if (res.headersSent || res.destroyed) {
        res.destroy();

        return;
      }

      res.writeHead(error.statusCode, error.headers).end();
    };

    send(req, `/${encodedPath}`, {
      root,
      cacheControl: false,
      dotfiles: 'allow',
      etag: false,
      index: false,
      lastModified: false,
    })
      .on('error', errorHandler)
      .pipe(res);
  };

  return {
    invalidate,
    publish,
    serve,
  };
};
