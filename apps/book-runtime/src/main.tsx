import ReactDOM from 'react-dom/client';

import { Page0 } from '@active-book/core/pages/Page0';

import { StoreProvider } from '@active-book/core/store';

import { getBookTheme } from '@active-book/book-builder/book';
import { missingVisualDefinitions } from '@active-book/book-builder/visualEffects';
import { assertTextPresetStyles } from '@active-book/book-builder/content';

import { createBookRuntime } from '@active-book/book-builder/components/custom/runtime';

import type { BuiltBookDocument } from '@active-book/book-builder/bookPreparation/compileBookDocument';
import { createCustomVisualDefinitions } from '@active-book/book-builder/components/custom/visual';

import {
  BookPage,
  SegmentEffectsReader,
  StartReading,
} from '@components';

import { loadCustomComponents } from './utils/loadCustomComponents';

import { AUDIO_UNLOCK_SRC, config } from './constants';

import bookDocumentJson from '../book.json?raw';

import '@active-book/common/styles';
import '@active-book/core/styles/styles.scss';
import '@active-book/book-builder/content/textMotion.css';
import './styles.scss';

const root = document.getElementById('root');

if (!root) {
  throw new Error('Root element was not found');
}

const bookRuntime = createBookRuntime('reader');
const lottieWasmUrl = new URL('./vendors/dotlottie-player.wasm', document.baseURI);

const start = async (): Promise<void> => {
  // Parse JSON so "__proto__" remains an own property in the compiled preset index.
  const document = JSON.parse(bookDocumentJson) as BuiltBookDocument;

  assertTextPresetStyles(document.textStyles);

  const { components, libraries } = await loadCustomComponents();

  const definitions = createCustomVisualDefinitions(libraries, bookRuntime);

  const missing = missingVisualDefinitions(document.visualEffects, definitions);

  if (missing.length) {
    libraries.forEach((cur) => cur.dispose());

    const missingMessage = missing.join(', ');

    throw new Error(`Не загружены определения эффектов: ${missingMessage}`);
  }

  const appearance = document.appearance;
  const bookTheme = appearance && {
    defaultTheme: 'book',
    customThemes: { book: getBookTheme(appearance) },
  };

  const bookConfig = {
    ...config,
    ...bookTheme,
    pages: document.pages.length,
  };

  const requestedPageId = new URLSearchParams(location.search).get('page');
  const initialPage = document.pages.find(({ id }) => id === requestedPageId);

  const reactRoot = ReactDOM.createRoot(root);

  const dispose = () => {
    reactRoot.unmount();

    libraries.forEach((cur) => cur.dispose());
  };

  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      dispose();
    }
  });

  const audioEffects = new Map(
    document.audioEffects.map((cur) => [cur.id, cur]),
  );

  const storyPages = document.pages.map((pageCur, index) => {
    const initialSegment = pageCur.document.content?.find(({ type, attrs }) => {
      return type === 'segment' && attrs?.isInitial === true;
    });

    const content = (
      <BookPage
        document={pageCur.document}
        page={index + 1}
        pageId={pageCur.id}
        customComponents={components}
        bookRuntime={bookRuntime}
        textStyles={document.textStyles}
        audioEffects={audioEffects}
      />
    );

    return {
      id: pageCur.id,
      content,
      initialSegmentId: initialSegment?.attrs?.id,
    };
  });

  reactRoot.render(
    <StoreProvider>
      <SegmentEffectsReader
        document={document}
        storyPages={storyPages}
        config={bookConfig}
        lottieWasmUrl={lottieWasmUrl.href}
        tableOfContents={[]}
        initialPageId={initialPage?.id}
        definitions={definitions}
      >
        <Page0
          header="Добро пожаловать"
          audioSrcForInit={AUDIO_UNLOCK_SRC}
          showButton={false}
          Footer={StartReading}
        />
      </SegmentEffectsReader>
    </StoreProvider>,
  );
};

void start().catch((error: unknown) => {
  console.error('[active-book] Cannot load custom browser components.', error);

  root.textContent = error instanceof Error ? error.message : 'Не удалось загрузить книгу';
});
