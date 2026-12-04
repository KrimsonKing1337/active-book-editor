import {
  afterEach,
  expect,
  test,
  vi,
} from 'vitest';

import { createProject } from '@root/tests/editor-effects/project';

import { trackProjectWrite } from '@project/pendingOperations';
import { openLocalProject } from '@project/projectService';
import { getLastProjectHandle } from '@project/storage';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test('OPFS fixture cleanup waits for an open project writer', async () => {
  const project = await createProject();
  await openLocalProject();
  const handle = await project.directory.getFileHandle('book.json');
  const book = await handle.getFile();
  const writer = await handle.createWritable();
  await writer.write(book);

  let release = () => {};
  const closeGate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const write = trackProjectWrite(async () => {
    await closeGate;
    await writer.close();
  });
  const remove = vi.spyOn(FileSystemDirectoryHandle.prototype, 'removeEntry');
  const disposal = project.dispose();
  const outcome = disposal.then(
    () => ({ disposed: true }),
    (error: unknown) => ({ disposed: false, error }),
  );

  try {
    await expect.poll(getLastProjectHandle).toBeNull();
    expect(remove).not.toHaveBeenCalled();
  } finally {
    release();
    await write;
    const result = await outcome;
    expect(result).toEqual({ disposed: true });
  }
});
