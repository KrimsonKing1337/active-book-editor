import type { ReactNode } from 'react';

import type { ContentParams, ModalContent } from '../@types';

import { AudioSettings } from '../../AudioSettings';
import { VibrationSettings } from '../../VibrationSettings';
import { FlashlightSettings } from '../../FlashlightSettings';
import { BackgroundSettings } from '../../BackgroundSettings';
import { FrameSettings } from '../../FrameSettings';

export const getModalContent = ({
  project,
  selectedEffect,
  assignmentControls,

  onUpdateEffect,
  onDuplicateEffect,
  onDeleteEffect,
  onLoadingChange,
}: ContentParams): ModalContent => {
  let modalTitle = 'Эффекты страницы';
  let modalDescription = 'Эффекты текущей страницы';
  let notice = 'Эффекты с автозапуском срабатывают при чтении собранной книги';
  let modalContent: ReactNode = null;

  if (selectedEffect?.type === 'audio') {
    modalTitle = 'Настройки звука';
    modalDescription = 'Параметры сохраняются в book.json и применяются в собранной книге';
    notice = 'Автозапуск доступен при чтении. В редакторе нажмите «Прослушать»';

    modalContent = (
      <AudioSettings
        key={selectedEffect.id}
        effect={selectedEffect}
        assignmentControls={assignmentControls}
        project={project}

        onLoadingChange={onLoadingChange}
        onUpdate={onUpdateEffect}
        onDuplicate={onDuplicateEffect}
        onDelete={onDeleteEffect}
      />
    );
  } else if (selectedEffect?.type === 'vibration') {
    modalTitle = 'Настройки вибрации';
    modalDescription = 'Вибрация запускается при открытии страницы на поддерживаемом устройстве';
    notice = 'Для тестирования вибрации в редакторе нажмите «Проверить»';

    modalContent = (
      <VibrationSettings
        key={selectedEffect.id}
        effect={selectedEffect}
        assignmentControls={assignmentControls}

        onUpdate={onUpdateEffect}
        onDuplicate={onDuplicateEffect}
        onDelete={onDeleteEffect}
      />
    );
  } else if (selectedEffect?.type === 'flashlight') {
    modalTitle = 'Настройки вспышки';
    modalDescription = 'Вспышка доступна на поддерживаемых устройствах. Экранная подсветка может её имитировать';
    notice = 'Для тестирования вспышки в редакторе нажмите «Проверить»';

    modalContent = (
      <FlashlightSettings
        key={selectedEffect.id}
        effect={selectedEffect}
        assignmentControls={assignmentControls}

        onUpdate={onUpdateEffect}
        onDuplicate={onDuplicateEffect}
        onDelete={onDeleteEffect}
      />
    );
  }

  if (selectedEffect?.type === 'background') {
    const kindLabels = {
      background: 'фона',
      image: 'изображения',
      video: 'видео',
      shadow: 'затемнения',
      component: 'фонового компонента',
    };

    const kindKey = selectedEffect.kind ?? 'background';
    const kindLabel = kindLabels[kindKey];

    modalTitle = `Настройки ${kindLabel}`;
    modalDescription = 'Фон отображается прямо на странице книги';
    notice = 'В редакторе можно независимо скрывать фон и нарратив';

    modalContent = (
      <BackgroundSettings
        key={selectedEffect.id}
        effect={selectedEffect}
        assignmentControls={assignmentControls}
        project={project}

        onLoadingChange={onLoadingChange}
        onUpdate={onUpdateEffect}
        onDuplicate={onDuplicateEffect}
        onDelete={onDeleteEffect}
      />
    );
  }

  if (selectedEffect?.type === 'frame') {
    const kindLabels = {
      shadow: 'рамочной тени',
      text: 'рамочного текста',
      component: 'рамочного компонента',
    };

    const kindKey = selectedEffect.kind ?? 'shadow';
    const kindLabel = kindLabels[kindKey];

    modalTitle = `Настройки ${kindLabel}`;
    modalDescription = 'Рамочные тени, текст и кастомные компоненты';
    notice = 'Расположение и анимации обновляются сразу на странице';

    modalContent = (
      <FrameSettings
        key={selectedEffect.id}
        effect={selectedEffect}
        assignmentControls={assignmentControls}

        onUpdate={onUpdateEffect}
        onDuplicate={onDuplicateEffect}
        onDelete={onDeleteEffect}
      />
    );
  }

  return {
    title: modalTitle,
    description: modalDescription,
    notice,
    content: modalContent,
  };
};
