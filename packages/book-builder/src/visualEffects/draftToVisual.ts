import type { JsonValue } from '@active-book/types';

import { createBuiltinRegistration } from '@active-book/core/controllers/visualEffects/utils';

import { resolveBackgroundOptions, resolveFrameOptions } from '../effects';

import type { AuthoredVisualEffect } from './@types';
import { type VisualDraft, visualToDraft } from './visualToDraft';

import { customVisualDefinitionId } from './definitions';

type DraftToVisualOptions = {
  draft: VisualDraft;
  pageIds: string[];
  previous?: AuthoredVisualEffect;
};

type RegistrationOptions = Parameters<typeof createBuiltinRegistration>[0]['options'];

const Z_INDEX_STYLE_PROPERTIES = [
  'style',
  'shadow',
  'text',
  'image',
  'video',
] as const;

export const draftToVisual = ({
  draft,
  pageIds,
  previous,
}: DraftToVisualOptions): AuthoredVisualEffect => {
  const {
    id,
    kind,
    type,
    name,
    options,
  } = draft;

  // Подготавливаем параметры встроенного эффекта
  let resolvedOptions;

  if (type === 'background') {
    resolvedOptions = resolveBackgroundOptions(options);
  } else {
    resolvedOptions = resolveFrameOptions(options);
  }

  const registrationOptions = {
    ...resolvedOptions,
    id,
    kind,
  };

  const registration = createBuiltinRegistration({
    type,
    options: registrationOptions as RegistrationOptions,
    lifetime: {
      type: 'page',
      page: 1,
    },
  });

  const defaultEffect = registration.effect;
  // Определяем реализацию компонента
  let definitionId = defaultEffect.definitionId;

  const component = options.component;

  if (kind === 'component' && component) {
    const componentId = `${component.package}/${component.name}`;

    definitionId = customVisualDefinitionId(type, componentId);
  }

  // Подготавливаем сериализуемые параметры
  let params: Record<string, JsonValue> = JSON.parse(JSON.stringify({
    ...options,
    kind,
  }));

  delete params.component;

  // Удаляем дублирующий zIndex: порядок хранится в depth.order
  for (const propertyCur of Z_INDEX_STYLE_PROPERTIES) {
    type ItemStyle = Record<string, JsonValue> | undefined;

    const item = params[propertyCur] as ItemStyle;
    let style = item;

    if (propertyCur !== 'style') {
      style = item?.style as ItemStyle;
    }

    if (style) {
      delete style.zIndex;
    }
  }

  if (previous?.options.definitionId === definitionId) {
    const previousDraft = visualToDraft(previous);
    const hasSameKind = previousDraft.kind === kind;
    const hasSameOptions = JSON.stringify(previousDraft.options) === JSON.stringify(options);

    if (hasSameKind && hasSameOptions) {
      // Changes to name, scope or layout must not rewrite the renderer's native parameters.
      params = structuredClone(previous.options.params);
    } else if (definitionId.startsWith('custom.')) {
      // The panel's kind and component reference are editor fields, not native parameters.
      const nativeParams = previous.options.params;

      delete params.kind;

      if (Object.hasOwn(nativeParams, 'kind')) {
        params.kind = nativeParams.kind;
      }

      if (Object.hasOwn(nativeParams, 'component')) {
        params.component = nativeParams.component;
      }
    }
  }

  // Placement and depth are authored metadata, shared by all visual implementations.
  const placement = draft.placement ?? previous?.options.placement ?? defaultEffect.placement;
  const depth = draft.depth ?? previous?.options.depth ?? defaultEffect.depth;
  const visibility = draft.visibility ?? previous?.options.visibility ?? defaultEffect.visibility;

  const effect: AuthoredVisualEffect['options'] = {
    definitionId,
    params,
    placement,
    visibility,
    depth,
  };

  const autoPlay = draft.autoPlay ?? previous?.options.autoPlay;

  if (autoPlay !== undefined) {
    effect.autoPlay = autoPlay;
  }

  return {
    id,
    name,
    pageIds,
    kind: 'visual',
    options: effect,
  };
};
