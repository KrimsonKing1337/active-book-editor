import fs from 'node:fs/promises';
import path from 'node:path';

import { preview, type PreviewServer } from 'vite';

const checkOutput = async (root: string) => {
  const directory = await fs.lstat(root);
  const entry = await fs.lstat(path.join(root, 'index.html'));

  if (!directory.isDirectory() || !entry.isFile()) {
    throw new Error('Результат сборки недоступен');
  }

  const files = await fs.readdir(root, { recursive: true, withFileTypes: true });

  if (files.some((file) => file.isSymbolicLink())) {
    throw new Error('Результат сборки содержит символические ссылки');
  }
};

// One local Vite preview server per Editor server, without a separate npm process.
export const createReaderPreview = (root: string) => {
  let server: PreviewServer | undefined;
  let available = false;
  let closed = false;

  const setAvailable = (value: boolean) => {
    available = value;
  };

  const restore = async () => {
    if (server) {
      await checkOutput(root);
      setAvailable(true);
    }
  };

  const open = async (): Promise<string> => {
    await checkOutput(root);

    if (closed) {
      throw new Error('Сервер редактора уже остановлен');
    }

    if (!server) {
      const started = await preview({
        configFile: false,
        root: path.dirname(root),
        appType: 'mpa',
        build: { outDir: root },
        preview: {
          host: '127.0.0.1',
          headers: { 'Cache-Control': 'no-store' },
        },
        plugins: [{
          name: 'active-book-reader-availability',
          configurePreviewServer(previewServer) {
            previewServer.middlewares.use((_req, res, next) => {
              if (!available) {
                res.writeHead(503).end('Reader build is not available');

                return;
              }

              next();
            });
          },
        }],
      });

      if (closed) {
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
    closed = true;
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
