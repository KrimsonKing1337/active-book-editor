import type { Page } from 'playwright';

export const organiseCatalogEffects = async (editor: Page) => {
  const button = (name: string) => editor.getByRole('button', { name, exact: true });
  const window = editor.getByRole('dialog', { name: 'Эффекты страницы' });
  const name = window.getByRole('textbox', { name: /^Название эффекта/ });
  const back = window.getByRole('button', { name: /Назад/ });
  const folder = window.getByRole('group', { name: 'Создать эффект в папке Каталог' });

  await button('Эффекты страницы').click();
  await button('Создать папку').click();
  await window.getByRole('textbox', { name: 'Название папки' }).fill('Каталог');
  await button('Сохранить папку').click();
  await folder.getByRole('button', { name: '+ Vibration', exact: true }).click();
  await button('Добавить вибрацию').click();
  await name.fill('Каталожный импульс');
  await back.click();

  await button('Страница 2').click();
  await folder.getByRole('button', { name: '+ Background', exact: true }).click();
  await button('Добавить фон').click();
  await name.fill('Каталожный фон');
  await back.click();

  await window.getByLabel('Действия папки Каталог').click();
  await button('Назначить страницы').click();
  await window.getByRole('textbox', { name: 'Номера страниц' }).fill('3');
  await button('Применить к папке').click();

  await window.getByRole('button', { name: /^Каталожный фон / }).click();
  await window.getByRole('combobox', { name: 'Папка эффекта' }).selectOption('');
  await window.getByRole('button', { name: 'Закрыть', exact: true }).click();
  await button('Страница 1').click();
};
