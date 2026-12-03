import type { ProjectOpenIssue } from '../../utils/projectOpenIssue';

import styles from '../../EditorScreen.module.scss';

type ProjectOpenErrorNoticeProps = {
  issue: ProjectOpenIssue;
  onDismiss: () => void;
};

export const ProjectOpenErrorNotice = ({
  issue,
  onDismiss,
}: ProjectOpenErrorNoticeProps) => {
  const {
    title,
    directoryName,
    reason,
    recovery,
    details,
  } = issue;

  return (
    <section className={styles.ProjectOpenError} aria-label="Ошибка открытия">
      <div className={styles.ProjectOpenErrorHeader}>
        <div role="alert">
          <strong>
            {title}
          </strong>

          {directoryName && (
            <span>
              Папка "{directoryName}"
            </span>
          )}

          <span>
            {reason}
          </span>
        </div>

        <button type="button" aria-label="Закрыть сообщение об ошибке открытия" onClick={onDismiss}>
          Закрыть
        </button>
      </div>

      <div>
        {recovery}
      </div>

      {details && (
        <details>
          <summary>
            Технические подробности
          </summary>

          <code>
            {details}
          </code>
        </details>
      )}
    </section>
  );
};
