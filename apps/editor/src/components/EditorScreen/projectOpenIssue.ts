import {
  FileSystemAccessUnsupportedError,
  InvalidProjectError,
  ProjectOpenError,
} from '@project/errors';

const operationTitles = {
  open: 'Не удалось открыть проект',
  restore: 'Не удалось восстановить последний проект',
  continue: 'Не удалось открыть последний проект',
};

type ProjectOpenOperation = keyof typeof operationTitles;

export type ProjectOpenIssue = {
  operation: ProjectOpenOperation;
  title: string;
  directoryName?: string;
  reason: string;
  recovery: string;
  details?: string;
};

const getTechnicalDetails = (error: unknown): string | undefined => {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }

  if (typeof error === 'string') {
    return error;
  }

  return undefined;
};

export const describeProjectOpenIssue = (
  operation: ProjectOpenOperation,
  error: unknown,
): ProjectOpenIssue => {
  const title = operationTitles[operation];
  let directoryName: string | undefined;
  let cause = error;

  if (error instanceof ProjectOpenError) {
    directoryName = error.directoryName;
    cause = error.cause;
  }

  if (cause instanceof InvalidProjectError) {
    let reason = cause.message.replace(/\.$/u, '');

    if (cause.cause instanceof SyntaxError) {
      reason = 'В book.json ошибка синтаксиса JSON';
    } else if (cause.cause instanceof Error) {
      reason = 'Структура book.json не соответствует формату ActiveBook';
    }

    const details = getTechnicalDetails(cause.cause);

    return {
      operation,
      title,
      directoryName,
      reason,
      recovery: 'Проверьте book.json и снова откройте эту папку',
      details,
    };
  }

  if (cause instanceof FileSystemAccessUnsupportedError) {
    return {
      operation,
      title,
      reason: 'Браузер не поддерживает выбор локальных папок',
      recovery: 'Откройте редактор в Chromium с доступом к локальным файлам',
    };
  }

  let reason = 'Не удалось прочитать папку или файл произведения';

  if (cause instanceof DOMException) {
    if (cause.name === 'NotAllowedError' || cause.name === 'SecurityError') {
      reason = 'Нет доступа к папке или файлу произведения';
    } else if (cause.name === 'NotFoundError') {
      reason = 'Папка или файл произведения больше недоступны';
    }
  }

  const details = getTechnicalDetails(cause);

  return {
    operation,
    title,
    directoryName,
    reason,
    recovery: 'Проверьте доступ к папке, затем попробуйте открыть её снова или выберите другую',
    details,
  };
};
