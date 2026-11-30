import type { PageRange } from '@active-book/types';

import { projectPageIds } from '@active-book/book-builder/authoredEffects';
import type { BookDocument } from '@active-book/book-builder/book';

type ProjectedScope = {
  ranges: PageRange[];
  groups: string[][];
};

export type EffectScopeConsequence = {
  id: string;
  name: string;
  kind: BookDocument['effects'][number]['kind'];
  before: ProjectedScope;
  after: ProjectedScope;
  change: 'grouping' | 'unassigned';
};

const projectScope = (order: readonly string[], pageIds: readonly string[]): ProjectedScope => {
  const ranges = projectPageIds(order, pageIds);
  const groups = ranges.map(({ from, to }) => order.slice(from - 1, to).sort());

  return { ranges, groups };
};

const partition = (groups: string[][], surviving: ReadonlySet<string>): string => {
  const keys: string[] = [];

  for (const group of groups) {
    const members = group.filter((pageId) => surviving.has(pageId));

    if (members.length) {
      keys.push(JSON.stringify(members));
    }
  }

  return JSON.stringify(keys.sort());
};

export const getEffectScopeConsequences = (before: BookDocument, after: BookDocument): EffectScopeConsequence[] => {
  const beforeOrder = before.pages.map(({ id }) => id);
  const afterOrder = after.pages.map(({ id }) => id);
  const surviving = new Set(afterOrder);
  const consequences: EffectScopeConsequence[] = [];

  for (const effect of before.effects) {
    if (!effect.pageIds.length) {
      continue;
    }

    // Structural operations can only remove assignments to deleted pages.
    const beforeScope = projectScope(beforeOrder, effect.pageIds);
    const afterScope = projectScope(afterOrder, effect.pageIds);
    const identity = {
      id: effect.id,
      name: effect.name,
      kind: effect.kind,
      before: beforeScope,
      after: afterScope,
    };

    if (!afterScope.ranges.length) {
      consequences.push({ ...identity, change: 'unassigned' });
      continue;
    }

    const beforePartition = partition(beforeScope.groups, surviving);
    const afterPartition = partition(afterScope.groups, surviving);

    if (beforePartition !== afterPartition) {
      consequences.push({ ...identity, change: 'grouping' });
    }
  }

  return consequences;
};
