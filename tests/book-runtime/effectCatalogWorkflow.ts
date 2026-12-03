import type { Page } from 'playwright';

export const organiseCatalogEffects = async (editor: Page) => {
  const button = (name: string) => editor.getByRole('button', { name, exact: true });
  const window = editor.getByRole('dialog', { name: 'Эффекты страницы' });
  const name = window.getByRole('textbox', { name: /^Название эффекта/ });
  const back = window.getByRole('button', { name: 'К каталогу', exact: true });
  const createInFolder = 'Создать эффект в папке Каталог';
  const folder = window.getByRole('group', { name: createInFolder });

  await button('Эффекты страницы').click();
  await button('Создать папку').click();
  await window.getByRole('textbox', { name: 'Название папки' }).fill('Каталог');
  await button('Сохранить папку').click();
  await button(createInFolder).click();
  await folder.getByRole('button', { name: 'Вибрация', exact: true }).click();
  await button('Добавить вибрацию').click();
  await name.fill('Каталожный импульс');
  await back.click();

  await button('Страница 2').click();
  await button(createInFolder).click();
  await folder.getByRole('button', { name: 'Фон', exact: true }).click();
  await button('Добавить фон').click();
  await window.getByText(/^Область действия —/).click();
  await button('Снять все назначения').click();
  await button('Открыть стенд').click();
  const sample = editor.getByRole('article', { name: 'Тестовый текст для предпросмотра' });
  await sample.waitFor();
  await name.fill('Каталожный фон');
  await button('Сохранить').click();
  await editor.getByText('Сохранено', { exact: true }).and(editor.locator('[aria-hidden="false"]')).waitFor();
  await button('Вернуться к странице').click();
  await sample.waitFor({ state: 'detached' });
  await window.getByRole('checkbox', { name: 'Страница 2', exact: true }).check();
  await back.click();

  await window.getByLabel('Действия папки Каталог').click();
  await button('Назначить страницы').click();
  await window.getByRole('textbox', { name: 'Номера страниц' }).fill('3');
  await button('Применить к папке').click();

  await window.getByRole('button', { name: /^Каталожный фон / }).click();
  await window.getByText('Папка и UUID', { exact: true }).click();
  await window.getByRole('combobox', { name: 'Папка эффекта' }).selectOption('');
  await window.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await button('Страница 1').click();
};
