import type { JsonValue, VisualEffectRegistration } from '@active-book/types';

import { useProjectAssetUrls } from '@project/assets';

const assetPaths = (value: JsonValue): string[] => {
  if (Array.isArray(value)) {
    return value.flatMap(assetPaths);
  }

  if (!value || typeof value !== 'object') {
    return [];
  }

  const entries = Object.entries(value);

  return entries.flatMap(([key, entry]) => {
    if (key === 'src' && typeof entry === 'string') {
      const hasPath = Boolean(entry.trim());
      const isExternalSource = /^(https?:|blob:|data:)/i.test(entry);

      if (hasPath && !isExternalSource) {
        return [entry];
      }
    }

    return assetPaths(entry);
  });
};

const resolveSources = (value: JsonValue, urls: Map<string, string>): JsonValue => {
  if (Array.isArray(value)) {
    return value.map((cur) => resolveSources(cur, urls));
  }

  if (!value || typeof value !== 'object') {
    return value;
  }

  const entries = Object.entries(value);

  const resolvedEntries = entries.map(([key, entry]) => {
    if (key === 'src' && typeof entry === 'string') {
      const replacement = urls.get(entry);

      if (replacement !== undefined) {
        return [key, replacement];
      }
    }

    const resolvedEntry = resolveSources(entry, urls);

    return [key, resolvedEntry];
  });

  return Object.fromEntries(resolvedEntries);
};

/** The project provider owns URLs; this adapter only projects visual-effect params. */
export const useVisualAssets = (registrations: VisualEffectRegistration[]) => {
  const paths = registrations.flatMap((cur) => assetPaths(cur.effect.params));
  const { urls, errors } = useProjectAssetUrls(paths);

  const availableRegistrations = registrations.filter((registrationCur) => {
    const paths = assetPaths(registrationCur.effect.params);

    return paths.every((pathCur) => {
      return urls.has(pathCur);
    });
  });

  const resolved = availableRegistrations.map((registrationCur) => {
    const { effect } = registrationCur;

    const params = resolveSources(effect.params, urls) as typeof effect.params;

    const resolvedEffect = {
      ...effect,
      params,
    };

    return {
      ...registrationCur,
      effect: resolvedEffect,
    };
  });

  return { registrations: resolved, errors };
};
