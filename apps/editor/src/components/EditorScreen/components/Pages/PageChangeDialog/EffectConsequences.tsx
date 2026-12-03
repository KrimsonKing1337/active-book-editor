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

  return ranges.map(({ from, to }) => {
    if (from === to) {
      return String(from);
    }

    return `${from}–${to}`;
  }).join(', ');
};

type EffectConsequencesProps = {
  consequences: EffectScopeConsequence[];
};

export const EffectConsequences = ({ consequences }: EffectConsequencesProps) => {
  const nameCounts = new Map<string, number>();
  const names = consequences.map(({ name }) => name.trim() || 'Без названия');

  for (const nameCur of names) {
    nameCounts.set(nameCur, (nameCounts.get(nameCur) ?? 0) + 1);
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
        const name = names[index];
        const occurrence = (nameOccurrences.get(name) ?? 0) + 1;

        nameOccurrences.set(name, occurrence);

        let label = kindLabels[kind];

        if ((nameCounts.get(name) ?? 0) > 1) {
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

            <div className={styles.Ranges} role="group" aria-label="Страницы до и после операции">
              <span>
                {beforeRanges}
              </span>

              <span aria-hidden="true">
                →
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
