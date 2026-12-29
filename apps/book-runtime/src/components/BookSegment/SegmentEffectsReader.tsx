import {
  type PropsWithChildren,
  createContext,
  useState,
} from 'react';

import { useSelector, useStore } from '@active-book/core/store';
import { mainSelectors } from '@active-book/core/store/main';

import { type AppWrapperProps, AppWrapper } from '@active-book/core/components/AppWrapper';
import type { SegmentActivity } from '@active-book/core/components/Segment';

import { isVisualEffectActive } from '@active-book/core/controllers/visualEffects';

import type { BuiltBookDocument } from '@active-book/book-builder/bookPreparation/compileBookDocument';
import { assertContentDocument } from '@active-book/book-builder/content';

import { createSegmentAudio } from './segmentAudio';

type SegmentEffectsContextValue = {
  audio: ReturnType<typeof createSegmentAudio>;
  audioEffects: ReadonlyMap<string, BuiltBookDocument['audioEffects'][number]>;
  visualIds: ReadonlySet<string>;
  showVisuals: (activity: SegmentActivity, ids: ReadonlySet<string>) => () => void;
};

type Context = SegmentEffectsContextValue | null;

export const SegmentEffectsContext = createContext<Context>(null);

type SessionProps = Omit<
  AppWrapperProps,
  | 'audioDescriptions'
  | 'hardwareEffects'
  | 'registrations'
  | 'hiddenVisualEffects'
>;

type SegmentEffectsReaderProps = PropsWithChildren<SessionProps> & {
  document: BuiltBookDocument;
};

type VisualActivity = {
  activity: SegmentActivity;
  ids: ReadonlySet<string>;
};

const collectVisualReferences = (
  document: BuiltBookDocument,
  visualIds: ReadonlySet<string>,
) => {
  const visualIdsByPage = new Map<string, Set<string>>();
  const controlledVisualIds = new Set<string>();

  if (!visualIds.size) {
    return { visualIdsByPage, controlledVisualIds };
  }

  for (const pageCur of document.pages) {
    const hasSegment = pageCur.document.content?.some(({ type }) => {
      return type === 'segment';
    });

    if (!hasSegment) {
      continue;
    }

    assertContentDocument(pageCur.document, `page "${pageCur.id}".document`);

    const ids = new Set<string>();

    for (const nodeCur of pageCur.document.content) {
      if (nodeCur.type !== 'segment') {
        continue;
      }

      for (const idCur of nodeCur.attrs.effectIds ?? []) {
        if (visualIds.has(idCur)) {
          ids.add(idCur);
          controlledVisualIds.add(idCur);
        }
      }
    }

    if (ids.size) {
      visualIdsByPage.set(pageCur.id, ids);
    }
  }

  return { visualIdsByPage, controlledVisualIds };
};

export const SegmentEffectsReader = ({ document, ...props }: SegmentEffectsReaderProps) => {
  const store = useStore();

  const page = useSelector(mainSelectors.page);
  const pageId = useSelector(mainSelectors.pageId);

  const [visible, setVisible] = useState<VisualActivity | null>(null);

  const [context] = useState<SegmentEffectsContextValue>(() => {
    const getAudioInstances = (id :string) => {
      return store.getState().audioEffects.audioInstances[id] ?? undefined;
    };

    const audio = createSegmentAudio(getAudioInstances);

    const audioEffects = new Map(
      document.audioEffects.map((effectCur) => {
        return [effectCur.id, effectCur];
      }),
    );

    const visualIds = new Set(
      document.visualEffects.map(({ effect }) => effect.id),
    );

    const showVisuals = (activity: SegmentActivity, ids: ReadonlySet<string>) => {
      setVisible({ activity, ids });

      return () => {
        setVisible((current) => {
          return current?.activity === activity ? null : current;
        });
      };
    };

    return {
      audio,
      audioEffects,
      visualIds,
      showVisuals,
    };
  });

  const [references] = useState(() => {
    return collectVisualReferences(document, context.visualIds);
  });

  const owned = pageId === null ? undefined : references.visualIdsByPage.get(pageId);

  const hiddenVisualEffects: string[] = [];

  for (const registrationCur of document.visualEffects) {
    const id = registrationCur.effect.id;

    if (!references.controlledVisualIds.has(id)) {
      continue;
    }

    if (!isVisualEffectActive(registrationCur.lifetime, page)) {
      // The visual host can retain surfaces from the preceding page while the next one prepares.
      hiddenVisualEffects.push(id);

      continue;
    }

    const visibleForSegment = visible?.ids.has(id) && !visible.activity.signal.aborted;

    if (owned?.has(id) && !visibleForSegment) {
      hiddenVisualEffects.push(id);
    }
  }

  return (
    <SegmentEffectsContext value={context}>
      <AppWrapper
        {...props}
        audioDescriptions={document.audioEffects}
        hardwareEffects={document.hardwareEffects}
        registrations={document.visualEffects}
        hiddenVisualEffects={hiddenVisualEffects}
      />
    </SegmentEffectsContext>
  );
};
