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
].join(', ');

export const validateListHtml = (document: Document, allowOpenSlice: boolean): void => {
  for (const list of document.querySelectorAll('ul, ol')) {
    const children = [...list.children];
    const hasLooseText = [...list.childNodes].some((node) => {
      return node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim());
    });

    if (!children.length || hasLooseText || children.some((child) => child.tagName !== 'LI')) {
      throw new Error('Список должен содержать пункты списка');
    }
  }

  for (const item of document.querySelectorAll('li')) {
    if (item.parentElement?.matches('ul, ol')) {
      continue;
    }

    const isOpenItem = allowOpenSlice && item.parentElement === document.body && item.hasAttribute('data-pm-slice');

    if (!isOpenItem) {
      throw new Error('Пункт списка должен находиться внутри списка');
    }
  }

  if (document.querySelector(`li :is(${complexListContent})`)) {
    throw new Error('В пунктах списка допускаются только текстовые блоки и вложенные списки');
  }
};
