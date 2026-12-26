import {
  type ChangeEvent,
  type ReactNode,

  useId,
  useEffect,
  useRef,
  useState,
} from 'react';

import { Slider } from '@active-book/core/components';

import { MAX_AUDIO_RELATIVE_VOLUME } from '@active-book/core/utils/effects/audio/audioVolume';

import { isAudioSource } from '@active-book/book-builder/authoredEffects';

import type { BookProject } from '@project/@types';
import type { FilePickerWindow, ProjectFileHandle } from '@project/@types/fileSystemAccess';

import { isAbortError } from '@project/errors';

import { usePageEffects } from '../../context';

import { AudioPreview } from '../AudioPreview';

import type {
  AudioEffectDraft,
  AudioOptions,
  OptionUpdater,
} from '../../@types';

import { IntegerInput } from '../IntegerInput';

import {
  TextInput,
  Select,
  Checkbox,
  Button,
  FileChooser,
} from '../EffectControls';

import styles from './AudioSettings.module.scss';

type NumericAudioOptionName = keyof Pick<
  AudioOptions,
  | 'delay'
  | 'stopBy'
>;

export type AudioSettingsProps = {
  effect: AudioEffectDraft;
  assignmentControls?: ReactNode;
  project: BookProject | null;

  onLoadingChange: (loading: boolean, message?: string) => void;
  onUpdate: (previousId: string, effect: AudioEffectDraft) => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export const AudioSettings = ({
  effect,
  assignmentControls,
  project,

  onLoadingChange,
  onUpdate,
  onDuplicate,
  onDelete,
}: AudioSettingsProps) => {
  const nameLabelId = useId();
  const nameHintId = useId();

  const { options } = effect;
  const { getCurrentEffects } = usePageEffects();

  const [isImporting, setIsImporting] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [importError, setImportError] = useState('');
  const [sourceDraft, setSourceDraft] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let loadingMessage = 'Подготавливаем аудио...';

    if (isImporting) {
      loadingMessage = 'Загружаем аудиофайл...';
    }

    const isLoading = isImporting || isPreviewLoading;

    onLoadingChange(isLoading, loadingMessage);
  }, [
    isImporting,
    isPreviewLoading,
    onLoadingChange,
  ]);

  useEffect(() => {
    return () => {
      onLoadingChange(false);
    };
  }, [onLoadingChange]);

  const updateName = (name: string) => {
    const updatedEffect = {
      ...effect,
      name,
    };

    onUpdate(effect.id, updatedEffect);
  };

  const updateOption: OptionUpdater<AudioOptions> = (name, value) => {
    const updatedOptions = {
      ...options,
      [name]: value,
    };

    const updatedEffect = {
      ...effect,
      options: updatedOptions,
    };

    onUpdate(effect.id, updatedEffect);
  };

  const updateNumber = (name: NumericAudioOptionName, value: string) => {
    const number = Number(value);

    if (!Number.isFinite(number)) {
      return;
    }

    const normalized = Math.max(0, number);

    updateOption(name, normalized);
  };

  const handleSourceChange = (src: string) => {
    if (!isAudioSource(src)) {
      setSourceDraft(src);

      return;
    }

    setSourceDraft(null);
    updateOption('src', src);
  };

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateName(event.target.value);
  };

  const importAudioFile = async (file: File, fileHandle?: ProjectFileHandle) => {
    if (!project) {
      setImportError('Сначала создайте или откройте проект книги');

      return;
    }

    setIsImporting(true);
    setImportError('');

    try {
      const source = await project.storage.importAssetFile(file, fileHandle);

      const currentEffects = getCurrentEffects();
      const current = currentEffects.find(({ id }) => id === effect.id);

      if (current?.type === 'audio') {
        setSourceDraft(null);

        const options = {
          ...current.options,
          src: source,
        };

        onUpdate(current.id, {
          ...current,
          options,
        });
      }
    } catch (error) {
      let msg = 'Не удалось импортировать аудиофайл';

      if (error instanceof Error) {
        msg = error.message;
      }

      setImportError(msg);
    } finally {
      setIsImporting(false);
    }
  };

  const handleChooseFile = async () => {
    const pickerWindow = window as unknown as FilePickerWindow;

    if (typeof pickerWindow.showOpenFilePicker !== 'function') {
      fileInputRef.current?.click();

      return;
    }

    try {
      const [fileHandle] = await pickerWindow.showOpenFilePicker({
        id: 'active-book-audio',
        types: [
          {
            description: 'Аудиофайлы',
            accept: {
              'audio/*': [
                '.mp3',
                '.ogg',
                '.wav',
                '.flac',
                '.m4a',
                '.aac',
              ],
            },
          },
        ],
      });

      if (!fileHandle) {
        return;
      }

      const file = await fileHandle.getFile();

      await importAudioFile(file, fileHandle);
    } catch (error) {
      if (isAbortError(error)) {
        return;
      }

      let errorText = 'Не удалось выбрать аудиофайл';

      if (error instanceof Error) {
        errorText = error.message;
      }

      setImportError(errorText);
    }
  };

  const handleAudioFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    event.target.value = '';

    if (!file) {
      return;
    }

    await importAudioFile(file);
  };

  const handleTypeChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const type = event.target.value as AudioOptions['type'];

    updateOption('type', type);
  };

  const handleAutoPlayChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const autoPlay = event.target.value as AudioOptions['autoPlay'];

    updateOption('autoPlay', autoPlay);
  };

  const handleLoopChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateOption('loop', event.target.checked);
  };

  const handleVolumeChange = (value: number) => {
    updateOption('relativeVolume', value);
  };

  const handleDelayChange = (value: number) => {
    updateNumber('delay', String(value));
  };

  const handleStopByChange = (value: number) => {
    updateNumber('stopBy', String(value));
  };

  const handleFadeOutChange = (event: ChangeEvent<HTMLInputElement>) => {
    updateOption('fadeOut', event.target.checked);
  };

  return (
    <div className={styles.AudioSettings}>
      <div className={styles.Fields}>
        <label className={styles.Field}>
          <span id={nameLabelId}>
            Название эффекта
          </span>

          <TextInput
            type="text"
            maxLength={120}
            value={effect.name}
            placeholder="Например, звук дождя"
            aria-labelledby={nameLabelId}
            aria-describedby={nameHintId}
            onChange={handleNameChange}
          />

          <small id={nameHintId}>
            Имя в каталоге
          </small>
        </label>

        <div className={styles.Field}>
          <label htmlFor="audio-source-path">
            Путь к аудиофайлу
          </label>

          <FileChooser
            inputId="audio-source-path"
            value={sourceDraft ?? options.src}
            fileInputRef={fileInputRef}
            accept="audio/*,.mp3,.ogg,.wav,.flac,.m4a,.aac"
            placeholder="assets/ambient.mp3"
            disabled={!project}

            onChange={handleSourceChange}
            onChoose={handleChooseFile}
            onFileChange={handleAudioFileChange}
          />

          {!project && (
            <small>
              Чтобы выбрать файл, сначала сохраните проект в выбранную папку или откройте существующий.
            </small>
          )}

          <small>
            Файлы из assets/ используются без копирования.
            Внешние файлы копируются в корень assets/
          </small>

          {sourceDraft !== null && (
            <small role="alert">
              Укажите путь внутри assets/ или корректный URL
            </small>
          )}

          {importError && (
            <small role="alert" className={styles.ImportError}>
              {importError}
            </small>
          )}
        </div>

        <label className={styles.Field}>
          <span>
            Тип звука
          </span>

          <Select value={options.type} onChange={handleTypeChange}>
            <option value="sfx">
              Звуковой эффект (sfx)
            </option>

            <option value="music">
              Музыка (music)
            </option>

            <option value="bg">
              Фоновый звук (bg)
            </option>
          </Select>
        </label>

        <AudioPreview effect={effect} onLoadingChange={setIsPreviewLoading} />

        <div className={styles.Field}>
          <span className={styles.VolumeLabel}>
            Относительная громкость

            <strong>
              {options.relativeVolume}%
            </strong>
          </span>

          <Slider
            label="Относительная громкость"
            value={options.relativeVolume}
            max={MAX_AUDIO_RELATIVE_VOLUME}
            onChange={handleVolumeChange}
          />
        </div>

        {assignmentControls}

        <label className={styles.Field}>
          <span>
            Автозапуск
          </span>

          <Select value={options.autoPlay} onChange={handleAutoPlayChange}>
            <option value="never">
              Никогда
            </option>

            <option value="onRangeEnter">
              При входе в область действия
            </option>

            <option value="onPageEnter">
              При каждом раскрытии страницы в области действия
            </option>
          </Select>
        </label>

        <small>
          Автозапуск работает только в собранной книге (режим чтения).
          В редакторе доступно ручное прослушивание
        </small>

        <Checkbox checked={options.loop} onChange={handleLoopChange}>
          Зациклить воспроизведение
        </Checkbox>

        <details className={styles.Advanced}>
          <summary>
            Дополнительные параметры
          </summary>

          <div className={styles.AdvancedFields}>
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
            </label>

            <label className={styles.Field}>
              <span>
                Остановить через (мс)
              </span>

              <IntegerInput
                min={0}
                max={999999}
                value={options.stopBy}
                onValueChange={handleStopByChange}
              />

              <small>
                0 — без автоматической остановки
              </small>
            </label>

            <Checkbox checked={options.fadeOut} onChange={handleFadeOutChange}>
              Плавно затухать при выгрузке
            </Checkbox>
          </div>
        </details>
      </div>

      <div className={styles.Actions}>
        <Button type="button" onClick={onDuplicate}>
          Дублировать
        </Button>

        <Button variant="danger" onClick={onDelete}>
          Удалить эффект
        </Button>
      </div>
    </div>
  );
};
