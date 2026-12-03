export class FileSystemAccessUnsupportedError extends Error {
  constructor() {
    super('File System Access API is not supported in this browser.');

    this.name = 'FileSystemAccessUnsupportedError';
  }
}

export class ExistingProjectError extends Error {
  constructor() {
    super('The selected directory already contains book.json.');

    this.name = 'ExistingProjectError';
  }
}

export class InvalidProjectError extends Error {
  public directoryName?: string;

  constructor(message = 'The selected directory is not a valid Active Book project.', options?: ErrorOptions) {
    super(message, options);

    this.name = 'InvalidProjectError';
  }
}

export class ProjectOpenError extends Error {
  constructor(public readonly directoryName: string, cause: unknown) {
    super(`Could not load project from "${directoryName}".`, { cause });

    this.name = 'ProjectOpenError';
  }
}

export const isAbortError = (error: unknown): boolean => {
  return error instanceof DOMException && error.name === 'AbortError';
};
