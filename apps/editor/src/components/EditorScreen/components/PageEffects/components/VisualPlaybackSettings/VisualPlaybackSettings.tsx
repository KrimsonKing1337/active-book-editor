import type { ChangeEvent } from 'react';

import type { EffectAutoPlay } from '@active-book/types';

import { useVisualEffects } from '@active-book/core/controllers/visualEffects';

import { Button, Select } from '../EffectControls';

type VisualPlaybackSettingsProps = {
  effectId: string;
  autoPlay?: EffectAutoPlay;
  onChange: (mode: EffectAutoPlay) => void;
};

export const VisualPlaybackSettings = ({
  effectId,
  autoPlay = 'never',
  onChange,
}: VisualPlaybackSettingsProps) => {
  const visualEffects = useVisualEffects();

  const changeMode = (e: ChangeEvent<HTMLSelectElement>) => {
    onChange(e.target.value as EffectAutoPlay);
  };

  const play = () => {
    void visualEffects?.getController(effectId)?.playback?.play();
  };

  const pause = () => {
    return visualEffects?.getController(effectId)?.playback?.pause();
  };

  const stop = () => {
    return visualEffects?.getController(effectId)?.playback?.stop();
  };

  return (
    <fieldset>
      <legend>
        Воспроизведение
      </legend>

      <label>
        Автозапуск в книге

        <Select value={autoPlay} onChange={changeMode}>
          <option value="never">
            Никогда
          </option>

          <option value="onRangeEnter">
            При входе в область действия
          </option>

          <option value="onPageEnter">
            При каждом раскрытии страницы
          </option>
        </Select>
      </label>

      <div>
        <Button type="button" onClick={play}>
          Старт
        </Button>

        <Button type="button" onClick={pause}>
          Пауза
        </Button>

        <Button type="button" onClick={stop}>
          Стоп
        </Button>
      </div>
    </fieldset>
  );
};
