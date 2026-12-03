import {
  type ChangeEvent,
  type ReactNode,
  useId,
} from 'react';

import type { EffectAutoPlay } from '@active-book/types';

import { useSelector } from '@active-book/core/store';

import { configSelectors } from '@active-book/core/store/config';
import { mainSelectors } from '@active-book/core/store/main';

import { useVibration } from '@active-book/core/hooks/effects';

import type {
  VibrationEffectDraft,
  VibrationOptions,
  OptionUpdater,
} from '../../@types';

import { IntegerInput } from '../IntegerInput';

import {
  AutoPlaySelect,
  TextInput,
  Button,
} from '../EffectControls';

import styles from './VibrationSettings.module.scss';

type NumericVibrationOptionName = keyof Pick<VibrationOptions, 'duration' | 'delay'>;

export type VibrationSettingsProps = {
  effect: VibrationEffectDraft;
  assignmentControls?: ReactNode;
  onUpdate: (previousId: string, effect: VibrationEffectDraft) => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export const VibrationSettings = ({
  effect,
  assignmentControls,
  onUpdate,
  onDuplicate,
  onDelete,
}: VibrationSettingsProps) => {
  const nameLabelId = useId();
  const nameHintId = useId();

  const { options } = effect;

  const { vibrationOn, vibrationOff } = useVibration();

  const isVibrationAvailable = useSelector(mainSelectors.isVibrationAvailable);
  const vibrationIsEnabled = useSelector(configSelectors.vibration);

  const canPreview = options.duration > 0;

  const updateName = (name: string) => {
    onUpdate(effect.id, {
      ...effect,
      name,
    });
  };

  const updateOption: OptionUpdater<VibrationOptions> = (name, value) => {
    const updatedEffect = {
      ...effect,

      options: {
        ...options,
        [name]: value,
      },
    };

    onUpdate(effect.id, updatedEffect);
  };

  const updateNumber = (name: NumericVibrationOptionName, value: string) => {
    const number = Number(value);

    if (!Number.isFinite(number)) {
      return;
    }

    let normalized = Math.max(0, number);

    if (name === 'duration') {
      normalized = Math.min(10000, normalized);
    }

    updateOption(name, normalized);
  };

  const handleNameChange = (e: ChangeEvent<HTMLInputElement>) => {
    updateName(e.target.value);
  };

  const handleDurationChange = (value: number) => {
    updateNumber('duration', String(value));
  };

  const handleDelayChange = (value: number) => {
    updateNumber('delay', String(value));
  };

  const handlePreview = () => {
    if (!canPreview) {
      return;
    }

    // The preview is immediate; delay applies to automatic playback in the reader.
    vibrationOn(options.duration);
  };

  const handleAutoPlaySelectChange = (mode: EffectAutoPlay) => {
    updateOption('autoPlay', mode);
  };

  let previewDescription = 'Проверка запускается сразу, без задержки';

  if (!canPreview) {
    previewDescription = 'Установите длительность больше нуля для проверки';
  } else if (!vibrationIsEnabled) {
    previewDescription = 'Аппаратная вибрация отключена. Будет показана экранная имитация';
  } else if (isVibrationAvailable === false) {
    previewDescription = 'Устройство не поддерживает вибрацию. Будет показана экранная имитация';
  }

  return (
    <div className={styles.VibrationSettings}>
      <div className={styles.Fields}>
        <label className={styles.Field}>
          <span id={nameLabelId}>
            Название эффекта
          </span>

          <TextInput
            type="text"
            maxLength={120}
            value={effect.name}
            placeholder="Например, лёгкий толчок"
            aria-labelledby={nameLabelId}
            aria-describedby={nameHintId}
            onChange={handleNameChange}
          />

          <small id={nameHintId}>
            Подпись на плитке эффекта, не попадает в сборку
          </small>
        </label>

        <label className={styles.Field}>
          <span>
            Длительность вибрации (мс)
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

        <div className={styles.Preview}>
          <Button type="button" disabled={!canPreview} onClick={handlePreview}>
            Проверить вибрацию
          </Button>

          <Button type="button" onClick={vibrationOff}>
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
