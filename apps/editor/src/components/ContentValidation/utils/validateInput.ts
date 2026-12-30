import { Fragment, Node } from '@tiptap/pm/model';

import { assertContentDocument, assertContentNode } from '@active-book/book-builder/content';

import { readSegmentHtmlAttributes } from '@components/SegmentNode/attributes';

import { validateMediaHtml } from '@components/MediaNode/utils';

import { validateListHtml } from './validateListHtml';

const selectors = {
  carousel: '[data-type="carousel"]',
  segment: '[data-type="segment"]',
  carouselSlide: '[data-type="carouselSlide"]',
};

const sourceTypes = new Set([
  'doc',
  'paragraph',
  'heading',
  'bulletList',
  'orderedList',
  'listItem',
  'text',
  'hardBreak',
  'coreComponent',
  'carousel',
  'carouselSlide',
  'segment',
  'image',
  'video',
]);

type InsertionContext = {
  insideSlide: boolean;
  allowSegment?: boolean;
  allowOpenSlice?: boolean;
};

const isOpenClipboardContainer = (element: Element): boolean => {
  const marker = element.getAttribute('data-pm-slice') ?? '';
  const match = /^(\d+) (\d+)(?: |$)/u.exec(marker);

  return !!match && Number(match[1]) > 0 && Number(match[2]) > 0;
};

const assertHtml = (html: string, context: InsertionContext): void => {
  const dom = new DOMParser().parseFromString(html, 'text/html');

  validateMediaHtml(dom);
  validateListHtml(dom, context.allowOpenSlice ?? false);

  for (const elementCur of dom.querySelectorAll('[data-type]')) {
    const type = elementCur.getAttribute('data-type');

    if (type && !sourceTypes.has(type)) {
      throw new Error(`Неизвестный тип содержимого: ${type}`);
    }
  }

  const segments = dom.querySelectorAll(selectors.segment);
  const containers = dom.querySelectorAll(selectors.carousel);

  for (const segmentCur of segments) {
    const sourceNested = segmentCur.parentElement !== dom.body;
    const isClipboardContext = context.allowOpenSlice && isOpenClipboardContainer(segmentCur);

    if (sourceNested || (!context.allowSegment && !isClipboardContext)) {
      throw new Error('Сегмент можно вставить только в основной поток страницы');
    }

    if (!segmentCur.matches('section') || !segmentCur.children.length) {
      throw new Error('Сегмент должен содержать хотя бы один блок');
    }

    readSegmentHtmlAttributes(segmentCur);
  }

  for (const slideCur of dom.querySelectorAll(selectors.carouselSlide)) {
    const parent = slideCur.parentElement;

    if (parent?.matches(`section${selectors.carousel}`)) {
      continue;
    }

    if (!context.allowOpenSlice || parent !== dom.body || !isOpenClipboardContainer(slideCur)) {
      throw new Error('Слайд должен находиться внутри карусели');
    }
  }

  for (const containerCur of containers) {
    const closestSelectors = `${selectors.carousel}, ${selectors.carouselSlide}`;
    const ancestor = containerCur.parentElement?.closest(closestSelectors);

    if (context.insideSlide || ancestor) {
      throw new Error('Карусель нельзя вставить внутрь слайда или другого контейнера');
    }

    if (!containerCur.children.length) {
      throw new Error('Карусель должна содержать хотя бы один слайд');
    }

    for (const slideCur of containerCur.children) {
      const slideSelectors = `section${selectors.carouselSlide}`;

      if (!slideCur.matches(slideSelectors) || !slideCur.children.length) {
        throw new Error('Карусель должна содержать слайды с блочным содержимым');
      }
    }
  }
};

export const validateClipboardHtml = (html: string, context: InsertionContext): void => {
  assertHtml(html, { ...context, allowOpenSlice: true });
};

const assertLocation = (type: string, context: InsertionContext) => {
  if (type === 'segment' && !context.allowSegment) {
    throw new Error('Сегмент можно вставить только в основной поток страницы');
  }

  if (type === 'carouselSlide') {
    throw new Error('Слайд должен находиться внутри карусели');
  }

  if (context.insideSlide && type === 'carousel') {
    throw new Error('Карусель нельзя вставить внутрь другого слайда');
  }
};

export const validateInput = (content: unknown, context: InsertionContext): void => {
  // TipTap accepts null (and an empty Fragment) as the clear-content input.
  if (content === null) {
    return;
  }

  if (typeof content === 'string') {
    assertHtml(content, context);

    return;
  }

  if (content instanceof Node || content instanceof Fragment) {
    validateInput(content.toJSON(), context);

    return;
  }

  if (Array.isArray(content)) {
    for (const childCur of content) {
      validateInput(childCur, context);
    }

    return;
  }

  if (typeof content === 'object' && 'type' in content && content.type === 'doc') {
    assertContentDocument(content);

    for (const nodeCur of content.content) {
      assertLocation(nodeCur.type, context);
    }

    return;
  }

  assertContentNode(content);
  assertLocation(content.type, context);
};
