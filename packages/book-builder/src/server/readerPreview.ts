import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';

import send from 'send';

import { READER_ENDPOINT } from './constants';
import {
  type OutputFile,
  findOutputFile,
  isSameEntry,
} from './readerOutput';

const getRequestedFile = (url: string): {
  buildId: string;
  filename: string
} | null => {
  const [pathname] = url.split('?', 1);
  const pathParts = /^\/([^/]+)\/(.*)$/.exec(pathname);

  if (!pathParts) {
    return null;
  }

  const [
    , buildId,
    encodedFilename,
  ] = pathParts;

  try {
    const filename = decodeURIComponent(encodedFilename || 'index.html');

    return { buildId, filename };
  } catch {
    return null;
  }
};

export const createReaderPreview = (root: string, onInvalidated: (buildId: string) => void) => {
  let published: {
    buildId: string;
    entry: OutputFile
  } | null = null;
  const responses = new Set<ServerResponse>();

  const invalidate = (): void => {
    const previous = published;
    published = null;

    for (const response of responses) {
      response.destroy();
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

    const encodedPath = file.relativePath.split(path.sep).map(encodeURIComponent).join('/');

    responses.add(res);
    res.once('close', () => responses.delete(res));

    send(req, `/${encodedPath}`, {
      root,
      cacheControl: false,
      dotfiles: 'allow',
      etag: false,
      index: false,
      lastModified: false,
    }).on('error', (error: {
      statusCode: number;
      headers?: Record<string, string>
    }) => {
      if (res.headersSent || res.destroyed) {
        res.destroy();

        return;
      }

      res.writeHead(error.statusCode, error.headers).end();
    }).pipe(res);
  };

  return {
    invalidate,
    publish,
    serve,
  };
};
