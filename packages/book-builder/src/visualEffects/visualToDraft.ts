import type {
  BackgroundEffect,
  BackgroundOptions,
  FrameEffect,
  FrameOptions,
} from '../effects';

import type { AuthoredVisualEffect } from './@types';

import { getVisualCategory, getVisualComponentId } from './definitions';

export type VisualDraft = BackgroundEffect | FrameEffect;

type PanelOptions = BackgroundOptions & FrameOptions & {
  kind?: VisualDraft['kind'];
};

/** A transient panel view. Depth and visibility remain authoritative in the description. */
export const visualToDraft = (description: AuthoredVisualEffect): VisualDraft => {
  const {
    id,
    options: effect,
    name,
  } = description;

  const type = getVisualCategory(effect.definitionId);
  const componentId = getVisualComponentId(effect.definitionId);

  // Authored options have passed JSON validation at the book boundary.
  const options = structuredClone(effect.params) as PanelOptions;

  let kind = options.kind;

  if (componentId) {
    kind = 'component';
  }

  delete options.kind;

  // An incomplete media effect is valid authoring data. Expose a stable empty item in the panel.
  if (!componentId && kind === 'image') {
    const image = options.image ?? { id, src: '' };
    options.image = { ...image, src: image.src ?? '' };
  }

  if (!componentId && kind === 'video') {
    const video = options.video ?? { id, src: '' };
    options.video = { ...video, src: video.src ?? '' };
  }

  // Восстанавливаем ссылку на пользовательский компонент
  if (componentId) {
    const separatorIndex = componentId.lastIndexOf('/');

    const packageName = componentId.slice(0, separatorIndex);
    const componentName = componentId.slice(separatorIndex + 1);

    options.component = {
      package: packageName,
      name: componentName,
    };
  }

  const placement = structuredClone(effect.placement);
  const depth = structuredClone(effect.depth);
  const visibility = structuredClone(effect.visibility ?? {});

  const draft = {
    id,
    type,
    kind,
    name,
    options,
    placement,
    depth,
    visibility,
  } as VisualDraft;

  if (effect.autoPlay !== undefined) {
    draft.autoPlay = effect.autoPlay;
  }

  return draft;
};
