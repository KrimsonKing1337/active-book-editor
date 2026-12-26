import type { ChangeEvent } from 'react';

import type { FrameOptions } from '@active-book/book-builder/effects';

import {
  IntegerInput,
} from '@components/EditorScreen/components/PageEffects/components/IntegerInput';
import { Select } from '@components/EditorScreen/components/PageEffects/components/EffectControls';

type ShadowItem = NonNullable<FrameOptions['shadow']>;
type FrameAnimation = NonNullable<ShadowItem['animation']>;
type AnimationPreset = NonNullable<FrameAnimation['preset']>;

type Preset = {
  value: AnimationPreset;
  label: string;
};

export type AnimationSettingsProps = {
  animation?: FrameAnimation;
  presets: Preset[];
  defaultDuration: number;
  onChange: (animation: FrameAnimation) => void;
};

export const AnimationSettings = ({
  animation = {},
  presets,
  defaultDuration,
  onChange,
}: AnimationSettingsProps) => {
  const updateAnimation = (changes: Partial<FrameAnimation>) => {
    onChange({
      ...animation,
      ...changes,
    });
  };

  const handlePresetChange = (e: ChangeEvent<HTMLSelectElement>) => {
    updateAnimation({ preset: e.target.value as AnimationPreset });
  };

  const handleDurationChange = (val: number) => {
    if (Number.isFinite(val) && val >= 0) {
      updateAnimation({ duration: val });
    }
  };

  const handleDelayChange = (val: number) => {
    if (Number.isFinite(val) && val >= 0) {
      updateAnimation({ delay: val });
    }
  };

  const handleIterationsChange = (val: number) => {
    if (Number.isInteger(val) && val > 0) {
      updateAnimation({ iterations: val });
    }
  };

  const handleIterationsModeChange = (e: ChangeEvent<HTMLSelectElement>) => {
    let value: number | 'infinite' = 1;

    if (e.target.value === 'infinite') {
      value = 'infinite';
    }

    updateAnimation({ iterations: value });
  };

  const iterations = animation.iterations;
  const showIterationsInput = typeof iterations === 'number';
  const selectPresetValue = animation.preset ?? presets[0].value;

  let iterationsMode = 'infinite';
  let iterationCountInputValue = 1;

  if (showIterationsInput) {
    iterationsMode = 'count';
    iterationCountInputValue = iterations;
  }

  const duration = animation.duration ?? defaultDuration;

  return (
    <fieldset>
      <legend>
        Анимация
      </legend>

      <label>
        <span>
          Пресет
        </span>

        <Select value={selectPresetValue} onChange={handlePresetChange}>
          {presets.map((presetCur) => {
            return (
              <option key={presetCur.value} value={presetCur.value}>
                {presetCur.label}
              </option>
            );
          })}
        </Select>
      </label>

      <label>
        <span>
          Длительность цикла (мс)
        </span>

        <IntegerInput
          min={0}
          max={999999}
          value={duration}
          onValueChange={handleDurationChange}
        />
      </label>

      <label>
        <span>
          Задержка (мс)
        </span>

        <IntegerInput
          min={0}
          max={999999}
          value={animation.delay}
          onValueChange={handleDelayChange}
        />
      </label>

      <label>
        <span>
          Повторений
        </span>

        <Select
          value={iterationsMode}
          onChange={handleIterationsModeChange}
        >
          <option value="infinite">
            Бесконечно
          </option>

          <option value="count">
            Указать количество
          </option>
        </Select>
      </label>

      {showIterationsInput && (
        <label>
          <span>
            Количество повторений
          </span>

          <IntegerInput
            min={1}
            max={999}
            value={iterationCountInputValue}
            onValueChange={handleIterationsChange}
          />
        </label>
      )}
    </fieldset>
  );
};
