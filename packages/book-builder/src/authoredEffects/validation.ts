import type { AuthoredEffect } from '@active-book/types';

import { assertAudioOptions } from '../audioEffects';
// The visualEffects barrel also exports compile.ts, which depends on authoredEffects.
import { assertVisualOptions } from '../visualEffects/validation';
import { isRecord } from '../effects/utils';

import { assertHardwareOptions } from './hardware';
import { readVisualSource } from './resources';

export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const authoredFields = new Set([
  'id',
  'name',
  'pageIds',
  'folderId',
  'kind',
  'options',
]);

type EffectAddressParams = {
  id?: unknown;
  name?: unknown;
};

export const getEffectAddress = (params: EffectAddressParams, index: number): string => {
  const { id, name } = params;

  if (typeof id !== 'string') {
    return `effects[${index}]`;
  }

  if (typeof name === 'string' && name.length > 0) {
    return `effects[${index}] "${name}" (${id})`;
  }

  return `effects[${index}] (${id})`;
};

type EffectValidation = {
  position: number;
  knownPages: ReadonlySet<string>;
  knownFolders: ReadonlySet<string>;
  ids: Set<string>;
};

function assertEffect(effect: unknown, validation: EffectValidation): asserts effect is AuthoredEffect {
  const {
    position,
    knownPages,
    knownFolders,
    ids,
  } = validation;

  if (!isRecord(effect)) {
    throw new Error(`effects[${position}]: expected an effect object`);
  }

  const address = getEffectAddress(effect, position);

  const {
    id,
    name,
    pageIds,
    folderId,
    kind,
    options,
  } = effect;

  const idError = `${address}.id: expected a UUID`;

  if (typeof id !== 'string') {
    throw new Error(idError);
  }

  if (!uuidPattern.test(id)) {
    throw new Error(idError);
  }

  const canonicalId = id.toLowerCase();

  if (ids.has(canonicalId)) {
    throw new Error(`${address}.id: duplicate effect UUID`);
  }

  if (typeof name !== 'string') {
    throw new Error(`${address}.name: expected a string`);
  }

  if (Object.hasOwn(effect, 'folderId')) {
    const folderError = `${address}.folderId: unknown effect folder ID "${String(folderId)}"`;

    if (typeof folderId !== 'string') {
      throw new Error(folderError);
    }

    if (!knownFolders.has(folderId)) {
      throw new Error(folderError);
    }
  }

  if (!Array.isArray(pageIds)) {
    throw new Error(`${address}.pageIds: expected an array of page IDs`);
  }

  const assigned = new Set<string>();

  for (const [index, pageId] of pageIds.entries()) {
    const pageAddress = `${address}.pageIds[${index}]`;

    if (typeof pageId !== 'string') {
      throw new Error(`${pageAddress}: unknown page ID "${String(pageId)}"`);
    }

    if (!knownPages.has(pageId)) {
      throw new Error(`${pageAddress}: unknown page ID "${pageId}"`);
    }

    if (assigned.has(pageId)) {
      throw new Error(`${pageAddress}: duplicate page ID "${pageId}"`);
    }

    assigned.add(pageId);
  }

  for (const keyCur of Object.keys(effect)) {
    if (!authoredFields.has(keyCur)) {
      throw new Error(`${address}.${keyCur}: unknown authored field`);
    }
  }

  const optionAddress = `${address}.options`;

  switch (kind) {
    case 'audio':
      assertAudioOptions(options, optionAddress);

      break;
    case 'visual':
      assertVisualOptions(options, optionAddress);
      readVisualSource(options, optionAddress);

      break;
    case 'vibration':
    case 'flashlight': {
      const flashlight = kind === 'flashlight';

      assertHardwareOptions(options, { address: optionAddress, flashlight });

      break;
    }
    default:
      throw new Error(`${address}.kind: unsupported authored effect kind`);
  }

  ids.add(canonicalId);
}

type ValidateAuthoredEffectsReferences = {
  pages: ReadonlySet<string>;
  folders: ReadonlySet<string>;
};

export const validateAuthoredEffects = (
  effects: unknown,
  references: ValidateAuthoredEffectsReferences,
): AuthoredEffect[] => {
  if (!Array.isArray(effects)) {
    throw new Error('effects: expected an array');
  }

  const ids = new Set<string>();
  const validated: AuthoredEffect[] = [];

  for (const [position, effect] of effects.entries()) {
    assertEffect(effect, {
      position,
      knownPages: references.pages,
      knownFolders: references.folders,
      ids,
    });

    validated.push(effect);
  }

  return validated;
};
