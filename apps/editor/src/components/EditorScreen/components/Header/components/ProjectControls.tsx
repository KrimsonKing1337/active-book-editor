import type { Ref } from 'react';

export type ProjectControlsProps = {
  disabled: boolean;
  isProjectBusy: boolean;
  openButtonRef?: Ref<HTMLButtonElement>;
  onNewProject: () => Promise<void>;
  onOpenProject: () => Promise<void>;
  onSaveProject: () => Promise<void>;
};

export const ProjectControls = ({
  disabled,
  isProjectBusy,
  openButtonRef,
  onNewProject,
  onOpenProject,
  onSaveProject,
}: ProjectControlsProps) => {
  let saveLabel = 'Сохранить';

  if (isProjectBusy) {
    saveLabel = 'Подождите...';
  }

  return (
    <>
      <button type="button" disabled={disabled} onClick={() => onNewProject()}>
        Новый проект
      </button>

      <button
        ref={openButtonRef}
        type="button"
        disabled={disabled}
        onClick={() => onOpenProject()}
      >
        Открыть проект
      </button>

      <button type="button" disabled={disabled} onClick={() => onSaveProject()}>
        {saveLabel}
      </button>
    </>
  );
};
