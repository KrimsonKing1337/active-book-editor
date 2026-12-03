import fs from 'node:fs/promises';
import path from 'node:path';

import { preview, type PreviewServer } from 'vite';

const checkOutput = async (root: string) => {
  const directory = await fs.lstat(root);
  const entry = await fs.lstat(path.join(root, 'index.html'));

  const isOutputDirectory = directory.isDirectory();
  const hasEntryFile = entry.isFile();

  if (!isOutputDirectory || !hasEntryFile) {
    throw new Error('Результат сборки недоступен');
  }

  const files = await fs.readdir(root, { recursive: true, withFileTypes: true });

  const hasSymbolicLinks = files.some((file) => file.isSymbolicLink());

  if (hasSymbolicLinks) {
    throw new Error('Результат сборки содержит символические ссылки');
  }
};

// One local Vite preview server per Editor server, without a separate npm process.
export const createReaderPreview = (root: string) => {
  let server: PreviewServer | undefined;
  let isAvailable = false;
  let isClosed = false;

  const setAvailable = (available: boolean) => {
    isAvailable = available;
  };

  const restore = async () => {
    if (!server || isClosed) {
      return;
    }

    await checkOutput(root);

    if (!isClosed) {
      setAvailable(true);
    }
  };

  const startServer = () => {
    return preview({
      configFile: false,
      root: path.dirname(root),
      appType: 'mpa',
      build: { outDir: root },
      preview: {
        host: '127.0.0.1',
        headers: { 'Cache-Control': 'no-store' },
      },
      plugins: [
        {
          name: 'active-book-reader-availability',
          configurePreviewServer(previewServer) {
          // eslint-disable-next-line max-params
            previewServer.middlewares.use((_req, res, next) => {
              if (!isAvailable) {
                res.writeHead(503).end('Reader build is not available');

                return;
              }

              next();
            });
          },
        },
      ],
    });
  };

  const open = async (): Promise<string> => {
    await checkOutput(root);

    if (isClosed) {
      throw new Error('Сервер редактора уже остановлен');
    }

    if (!server) {
      const started = await startServer();

      if (isClosed) {
        started.httpServer.close();

        throw new Error('Сервер редактора уже остановлен');
      }

      server = started;
    }

    const url = server.resolvedUrls?.local[0];

    if (!url) {
      throw new Error('Не удалось получить адрес предпросмотра');
    }

    setAvailable(true);

    return url;
  };

  const close = async () => {
    isClosed = true;
    setAvailable(false);

    const httpServer = server?.httpServer;

    if (!httpServer?.listening) {
      return;
    }

    await new Promise<void>((resolve) => {
      httpServer.close(() => resolve());

      if ('closeAllConnections' in httpServer) {
        httpServer.closeAllConnections();
      }
    });
  };

  return {
    open,
    setAvailable,
    restore,
    close,
  };
};
