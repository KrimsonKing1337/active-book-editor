import type { EffectFolder } from '@active-book/types';

import { uuidPattern } from '../authoredEffects';
import { isRecord } from '../effects/utils';

export const readEffectFolders = (value: unknown): EffectFolder[] => {
  if (!Array.isArray(value)) {
    throw new Error('effectFolders: expected an array');
  }

  const folders: EffectFolder[] = [];
  const ids = new Set<string>();

  for (const [index, folder] of value.entries()) {
    const address = `effectFolders[${index}]`;

    if (!isRecord(folder)) {
      throw new Error(`${address}: expected a folder object`);
    }

    const { id, name } = folder;

    const idError = `${address}.id: expected a UUID`;

    if (typeof id !== 'string') {
      throw new Error(idError);
    }

    if (!uuidPattern.test(id)) {
      throw new Error(idError);
    }

    const canonicalId = id.toLowerCase();

    if (ids.has(canonicalId)) {
      throw new Error(`${address}.id: duplicate folder UUID`);
    }

    if (typeof name !== 'string' || !name.trim()) {
      throw new Error(`${address}.name: expected a nonempty name`);
    }

    for (const keyCur of Object.keys(folder)) {
      if (keyCur !== 'id' && keyCur !== 'name') {
        throw new Error(`${address}.${keyCur}: unknown folder field`);
      }
    }

    ids.add(canonicalId);
    folders.push({ id, name });
  }

  return folders;
};
