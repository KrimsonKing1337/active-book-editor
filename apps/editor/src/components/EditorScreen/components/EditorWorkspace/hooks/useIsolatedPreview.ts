import {
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import type { AuthoredEffect } from '@active-book/types';

type PreviewRequest = {
  effectId: string;
  pageScope: string;
  scrollTop: number;
  number: number;
};

type IsolatedPreviewOptions = {
  effects: readonly AuthoredEffect[];
  pageScope: string;
};

type IsolatedPreviewActiveEffect = {
  effect: AuthoredEffect;
  number: number;
};

export const useIsolatedPreview = ({ effects, pageScope }: IsolatedPreviewOptions) => {
  const [request, setRequest] = useState<PreviewRequest | null>(null);

  const former = useRef<PreviewRequest | null>(null);
  const serial = useRef(0);
  const canvasRef = useRef<HTMLElement>(null);

  let effect: AuthoredEffect | undefined;

  if (request?.pageScope === pageScope) {
    effect = effects.find(({ id }) => id === request.effectId);
  }

  const isActive = Boolean(effect);

  useLayoutEffect(() => {
    const narrative = canvasRef.current?.querySelector('#narrative');

    if (request && isActive) {
      former.current = request;

      if (narrative) {
        narrative.scrollTop = 0;
      }

      return;
    }

    if (narrative && former.current?.pageScope === pageScope) {
      narrative.scrollTop = former.current.scrollTop;
    }

    former.current = null;

    if (request) {
      setRequest(null);
    }
  }, [
    isActive,
    pageScope,
    request,
  ]);

  const open = (effectId: string) => {
    const effectExists = effects.some(({ id }) => id === effectId);

    if (!effectExists) {
      return;
    }

    const narrative = canvasRef.current?.querySelector('#narrative');

    serial.current += 1;

    const scrollTop = narrative?.scrollTop ?? 0;

    setRequest({
      effectId,
      pageScope,
      scrollTop,
      number: serial.current,
    });
  };

  const close = () => {
    setRequest(null);
  };

  const number = request?.number ?? 0;

  let active: IsolatedPreviewActiveEffect | undefined;

  if (effect) {
    active = { effect, number };
  }

  return {
    canvasRef,
    active,
    open,
    close,
  };
};
