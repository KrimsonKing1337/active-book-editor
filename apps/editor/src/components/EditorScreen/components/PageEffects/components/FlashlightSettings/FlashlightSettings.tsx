import {
  type ChangeEvent,
  type ReactNode,
  useId,
} from 'react';

import type { EffectAutoPlay } from '@active-book/types';

import { useSelector } from '@active-book/core/store';

import { configSelectors } from '@active-book/core/store/config';
import { mainSelectors } from '@active-book/core/store/main';

import { useFlashlight } from '@active-book/core/hooks/effects';

import type {
  FlashlightEffectDraft,
  FlashlightOptions,
  OptionUpdater,
} from '../../@types';

import { IntegerInput } from '../IntegerInput';

import {
  AutoPlaySelect,
  TextInput,
  Checkbox,
  Button,
} from '../EffectControls';

import styles from './FlashlightSettings.module.scss';

type NumericFlashlightOptionName = keyof Pick<FlashlightOptions, 'duration' | 'delay' | 'speed'>;

export type FlashlightSettingsProps = {
  effect: FlashlightEffectDraft;
  assignmentControls?: ReactNode;
  onUpdate: (previousId: string, effect: FlashlightEffectDraft) => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export const FlashlightSettings = ({
  effect,
  assignmentControls,
  onUpdate,
  onDuplicate,
  onDelete,
}: FlashlightSettingsProps) => {
  const nameLabelId = useId();
  const nameHintId = useId();

  const { options } = effect;

  const { flashlightOn, flashlightOff } = useFlashlight({
    withFrameShadow: options.withFrameShadow,
    speed: options.speed,
  });

  const isFlashlightAvailable = useSelector(mainSelectors.isFlashlightAvailable);
  const flashlightEnabled = useSelector(configSelectors.flashlight);

  const canUseTorch = flashlightEnabled && isFlashlightAvailable !== false;
  const hasPreviewOutput = canUseTorch || options.withFrameShadow;
  const canPreview = options.duration > 0 && hasPreviewOutput;

  const updateName = (name: string) => {
    const updatedEffect = {
      ...effect,
      name,
    };

    onUpdate(effect.id, updatedEffect);
  };

  const updateOption: OptionUpdater<FlashlightOptions> = (name, value) => {
    const updatedEffect = {
      ...effect,

      options: {
        ...options,
        [name]: value,
      },
    };

    onUpdate(effect.id, updatedEffect);
  };

  const updateNumber = (name: NumericFlashlightOptionName, value: string) => {
    const number = Number(value);

    if (!Number.isFinite(number)) {
      return;
    }

    let normalized = Math.max(0, number);

    if (name === 'duration') {
      normalized = Math.min(10000, normalized);
    } else if (name === 'speed') {
      normalized = Math.max(1, normalized);
    }

    updateOption(name, normalized);
  };

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateName(event.target.value);
  };

  const handleDurationChange = (value: number) => {
    updateNumber('duration', String(value));
  };

  const handleDelayChange = (value: number) => {
    updateNumber('delay', String(value));
  };

  const handleSpeedChange = (value: number) => {
    updateNumber('speed', String(value));
  };

  const handleFrameShadowChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateOption('withFrameShadow', event.target.checked);
  };

  const handlePreview = () => {
    if (!canPreview) {
      return;
    }

    // Preview plays immediately, bypassing the saved automatic playback delay.
    void flashlightOn(options.duration);
  };

  const handleAutoPlaySelectChange = (mode: EffectAutoPlay) => {
    updateOption('autoPlay', mode);
  };

  const mayRequestCamera = canUseTorch && isFlashlightAvailable === null;

  let previewDescription = 'Фонарик недоступен. Включите frameShadow для экранной имитации';

  if (!options.duration) {
    previewDescription = 'Установите длительность больше нуля для проверки';
  } else if (canPreview && mayRequestCamera) {
    previewDescription = 'Проверка запускается сразу. Браузер может запросить доступ к камере';
  } else if (canPreview) {
    previewDescription = 'Проверка запускается сразу, без задержки';
  } else if (!flashlightEnabled) {
    previewDescription = 'Фонарик отключён в настройках. Можно использовать frameShadow';
  }

  return (
    <div className={styles.FlashlightSettings}>
      <div className={styles.Fields}>
        <label className={styles.Field}>
          <span id={nameLabelId}>
            Название эффекта
          </span>

          <TextInput
            aria-labelledby={nameLabelId}
            aria-describedby={nameHintId}
            type="text"
            maxLength={120}
            value={effect.name}
            onChange={handleNameChange}
            placeholder="Например, разряд молнии"
          />

          <small id={nameHintId}>
            Подпись на плитке эффекта, не попадает в сборку
          </small>
        </label>

        <label className={styles.Field}>
          <span>
            Длительность вспышки (мс)
          </span>

          <IntegerInput
            min={0}
            max={10000}
            value={options.duration}
            onValueChange={handleDurationChange}
          />
        </label>

        <label className={styles.Field}>
          <span>
            Задержка (мс)
          </span>

          <IntegerInput
            min={0}
            max={999999}
            value={options.delay}
            onValueChange={handleDelayChange}
          />

          <small>
            Время от раскрытия страницы до автозапуска
          </small>
        </label>

        {assignmentControls}
        {/*---*/}
        <AutoPlaySelect value={options.autoPlay} onChange={handleAutoPlaySelectChange} />

        <Checkbox checked={options.withFrameShadow} onChange={handleFrameShadowChange}>
          Дублировать вспышку экранной подсветкой (frameShadow)
        </Checkbox>

        {options.withFrameShadow && (
          <label className={styles.Field}>
            <span>
              Период мерцания frameShadow (мс)
            </span>

            <IntegerInput
              min={1}
              max={99999}
              value={options.speed}
              onValueChange={handleSpeedChange}
            />
          </label>
        )}

        <div className={styles.Preview}>
          <Button type="button" disabled={!canPreview} onClick={handlePreview}>
            Проверить вспышку
          </Button>

          <Button type="button" onClick={flashlightOff}>
            Стоп
          </Button>

          <small>
            {previewDescription}
          </small>
        </div>
      </div>

      <div className={styles.Actions}>
        <Button type="button" onClick={onDuplicate}>
          Дублировать
        </Button>

        <Button type="button" variant="danger" onClick={onDelete}>
          Удалить эффект
        </Button>
      </div>
    </div>
  );
};
