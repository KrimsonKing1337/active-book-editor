const complexListContent = [
  'audio',
  'video',
  'img',
  'iframe',
  'canvas',
  'table',
  'active-book-component',
  '[data-type="coreComponent"]',
  '[data-type="carousel"]',
  '[data-type="carouselSlide"]',
  '[data-type="segment"]',
  '[data-type="image"]',
  '[data-type="video"]',
];

export const validateListHtml = (document: Document, allowOpenSlice: boolean): void => {
  const listElements = document.querySelectorAll('ul, ol');

  for (const listElementCur of listElements) {
    const children = [...listElementCur.children];

    const hasLooseText = [...listElementCur.childNodes].some((nodeCur) => {
      return nodeCur.nodeType === Node.TEXT_NODE && Boolean(nodeCur.textContent?.trim());
    });

    const hasNoLi = children.some((cur) => cur.tagName !== 'LI');

    if (!children.length || hasLooseText || hasNoLi) {
      throw new Error('Список должен содержать пункты списка');
    }
  }

  const itemElements = document.querySelectorAll('li');

  for (const itemElementCur of itemElements) {
    if (itemElementCur.parentElement?.matches('ul, ol')) {
      continue;
    }

    const isBody = itemElementCur.parentElement === document.body;
    const hasPmSliceDataAttr = itemElementCur.hasAttribute('data-pm-slice');

    const isOpenItem = allowOpenSlice && isBody && hasPmSliceDataAttr;

    if (!isOpenItem) {
      throw new Error('Пункт списка должен находиться внутри списка');
    }
  }

  const selector = complexListContent.join(', ');

  if (document.querySelector(`li :is(${selector})`)) {
    throw new Error('В пунктах списка допускаются только текстовые блоки и вложенные списки');
  }
};
