import type { ProjectOpenIssue } from '../../projectOpenIssue';

import styles from '../../EditorScreen.module.scss';

type ProjectOpenErrorNoticeProps = {
  issue: ProjectOpenIssue;
};

export const ProjectOpenErrorNotice = ({ issue }: ProjectOpenErrorNoticeProps) => {
  const {
    title,
    directoryName,
    reason,
    recovery,
    details,
  } = issue;

  return (
    <section className={styles.ProjectOpenError} aria-label="Ошибка открытия">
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
