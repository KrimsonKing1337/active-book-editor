import type { EffectAutoPlay } from '@active-book/types';

import { useVisualEffects } from '@active-book/core/controllers/visualEffects';

import { AutoPlaySelect, Button } from '../EffectControls';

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

  const play = () => {
    void visualEffects?.getController(effectId)?.playback?.play();
  };

  const pause = () => {
    visualEffects?.getController(effectId)?.playback?.pause();
  };

  const stop = () => {
    visualEffects?.getController(effectId)?.playback?.stop();
  };

  return (
    <fieldset>
      <legend>
        Воспроизведение
      </legend>

      <AutoPlaySelect value={autoPlay} onChange={onChange} />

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
