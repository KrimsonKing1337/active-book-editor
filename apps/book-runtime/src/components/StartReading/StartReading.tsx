import { useGoToPage } from '@active-book/core/hooks/control';

import styles from './StartReading.module.scss';

export const StartReading = () => {
  const { goToPage } = useGoToPage();

  const handleStart = () => {
    goToPage(1);
  };

  // Native button activation (mouse, touch, keyboard) also triggers Page0's audio-unlock listener.
  return (
    <button className={styles.StartReading} type="button" onClick={handleStart}>
      Начать читать
    </button>
  );
};
