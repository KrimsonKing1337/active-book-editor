import type { PageRange } from '@active-book/types';

import type { EffectScopeConsequence } from '../../../book/effectScopeConsequences';

import styles from './PageChangeDialog.module.scss';

const kindLabels = {
  audio: 'Звук',
  visual: 'Визуальный эффект',
  vibration: 'Вибрация',
  flashlight: 'Вспышка',
};

const describeRanges = (ranges: PageRange[]): string => {
  if (!ranges.length) {
    return 'Без страниц';
  }

  const labels = ranges.map(({ from, to }) => {
    if (from === to) {
      return String(from);
    }

    return `${from}–${to}`;
  });

  return labels.join(', ');
};

type EffectConsequencesProps = {
  consequences: EffectScopeConsequence[];
};

export const EffectConsequences = ({ consequences }: EffectConsequencesProps) => {
  const names = consequences.map(({ name }) => {
    return name.trim() || 'Без названия';
  });

  const nameCounts = new Map<string, number>();

  for (const nameCur of names) {
    const count = nameCounts.get(nameCur) ?? 0;

    nameCounts.set(nameCur, count + 1);
  }

  const nameOccurrences = new Map<string, number>();

  return (
    <ul className={styles.Effects}>
      {consequences.map(({
        id,
        kind,
        before,
        after,
        change,
      }, index) => {
        let label = kindLabels[kind];
        const name = names[index];

        const occurrenceCount = nameOccurrences.get(name) ?? 0;
        const nameCount = nameCounts.get(name) ?? 0;

        const occurrence = occurrenceCount + 1;

        nameOccurrences.set(name, occurrence);

        if (nameCount > 1) {
          label = `${label} · № ${occurrence}`;
        }

        const beforeRanges = describeRanges(before.ranges);
        const afterRanges = describeRanges(after.ranges);

        return (
          <li key={id}>
            <strong>
              {name}
            </strong>

            <span className={styles.EffectLabel}>
              {label}
            </span>

            <div
              className={styles.Ranges}
              role="group"
              aria-label="Страницы до и после операции"
            >
              <span className={styles.AssistiveLabel}>
                До операции
              </span>

              <span>
                {beforeRanges}
              </span>

              <span aria-hidden="true">
                →
              </span>

              <span className={styles.AssistiveLabel}>
                После операции
              </span>

              <strong>
                {afterRanges}
              </strong>
            </div>

            {change === 'unassigned' && (
              <div className={styles.Loss}>
                Эффект останется без назначенных страниц
              </div>
            )}

            {change === 'grouping' && (
              <div className={styles.Change}>
                Изменится непрерывность области действия
              </div>
            )}

            <details className={styles.Technical}>
              <summary>
                UUID эффекта
              </summary>

              <code>
                {id}
              </code>
            </details>
          </li>
        );
      })}
    </ul>
  );
};
