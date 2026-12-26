# ActiveBook: редактор и сборщик историй

Редактор иммерсивных историй с предпросмотром на настоящем
`@active-book/core`. Здесь же находятся сборщик проектов и production reader.
React 19 и TipTap отвечают за интерфейс и редактирование; Vite собирает приложения.

Проект находится **до первого релиза**. На новом движке ещё нет выпущенных книг.
Демонстрационные проекты и browser-тесты показывают текущую реализацию, но не заменяют
готовый продукт. API и формат проекта ещё могут меняться.

## Что уже реализовано

- Несколько упорядоченных страниц с постоянными ID, переключением и перестановкой.
- Редактирование текста, заголовков, форматирования, изображений, видео и каруселей.
- Настройки визуальных эффектов и их размещения, фонового аудио и других эффектов книги.
- Предпросмотр через core, выбранные эффекты и параметры их отображения.
- Локальные проекты в папках: сохранение, автосохранение и восстановление последнего проекта.
- Импорт пользовательских библиотек компонентов/визуальных renderer из TGZ.
- Сборка проекта в статический production reader.

Сохранение папок требует **File System Access API**. Для полного рабочего процесса
используйте современный Chromium/Chrome на `localhost` или HTTPS. В другом браузере
поддержка файловых разрешений и отдельных медиа/эффектов может отличаться.
Нет заявленной поддержки ветвящегося сюжета, облачного сервера проектов или совместного редактирования.

## Установка с нуля

Нужны Git, Node.js **24 LTS** (24.15+ в ветке 24.x), npm **11.x**.
В `.nvmrc` — **24.19.0**, проверяемая версия npm — **11.9.0**.
Следуйте [общей инструкции установки четырёх репозиториев](https://github.com/KrimsonKing1337/active-book-common/blob/main/README.md#установка-с-нуля-и-запуск-редактора).
Она включает сборку Core до `npm ci` в Editor и запуск `npm run dev`.

Dev-сервер работает до Ctrl+C. Откройте URL Vite, обычно `http://localhost:5173`.
Разрешите выбор папки при создании
или открытии проекта. Для технического просмотра можно открыть `example-book/`
либо создать проект в пустой папке. В репозитории уже есть демонстрационная библиотека,
поэтому дополнительный `active-book-custom-test` для запуска не нужен.

Для явного адреса/порта запускайте workspace-команду с передачей аргументов Vite:

```sh
npm run dev -w active-book-editor -- --host 127.0.0.1 --port 5173 --strictPort
```

## Как подключено ядро

Корневая зависимость — **`@active-book/core: file:../active-book-core`**.
`npm ci` создаёт локальную ссылку, а пакетные точки входа читаются из собранного
`lib/src/` Core. Зависимости Common, Types и Core устанавливаются в их собственных
каталогах. Core собирается отдельной командой до установки Editor.

После изменения ядра остановите dev-сервер, выполните здесь:

```sh
npm run core:build
npm run dev
```

`core:build` пересобирает соседний Core без смены версии. Конфигурации Vite
редактора и сборщика настраивают dedupe `react`/`react-dom` и обработку SCSS,
SVG и dotLottie WASM связанного пакета.
Dev-сервер разрешает HTTP-доступ к статическим ресурсам `lib/src/assets/` связанного core;
`fs.strict` сохраняется, весь родительский каталог не открывается. Vite автоматически
сканирует связанный ESM-пакет и обнаруживает его зависимости без ручного `optimizeDeps`.
Результаты холодных запусков и проверки ресурсов описаны в [отчёте](docs/vite-cold-start.md).
Не меняйте `preserveSymlinks` и не используйте `npm link` вместо документированного `file:`.

`npm run core:package` предназначен для отдельной проверки упаковки. Он вызывает
`build` и `packaging` в Core, оставляя тот же локальный путь зависимости и
ту же версию. Формат архива и команды Core описаны в разделе
[«Production-упаковка»](https://github.com/KrimsonKing1337/active-book-core/blob/main/README.md#production-упаковка).
Прежний порядок установки Core из архива сохранён в
[историческом документе](docs/core-tgz-development.md). Пользовательские библиотеки
по-прежнему подключаются из TGZ на уровне проекта книги.

## Проекты и сборка reader

`book.json` хранит страницы и объявления эффектов; `assets/` — ресурсы проекта.
Необязательный `package.json` книги и каталог `dependencies/` описывают
пользовательские TGZ-библиотеки компонентов и визуальных эффектов.
В Editor кнопка **Собрать книгу** сохраняет текущий документ и передаёт его
вместе с ресурсами в Builder. **Предпросмотр** делает то же самое и после
успешной сборки открывает Reader в новой вкладке через Vite preview.
Отдельную команду в консоли запускать не нужно. Чтобы увидеть новые правки,
снова нажмите **Предпросмотр**. При ошибке сборки новая вкладка закрывается.

Предпросмотр доступен после первого сохранения или открытия проекта
при локальном запуске `npm run dev`.
Один Vite preview обслуживает общую папку `dist-book/`; при сборке и после
ошибки он временно недоступен. Старые вкладки не являются снимками отдельных
сборок. Не запускайте параллельную CLI-сборку в том же workspace.
[Подробнее](docs/multipage-books.md#opening-a-built-book-from-editor).

Из корня editor:

```sh
npm run build:editor
npm run build:book
npm run preview
```

`build:editor` создаёт `apps/editor/dist/`. `build:book` использует `example-book/`,
включая зафиксированную демонстрационную библиотеку
`dependencies/active-book-custom-test-0.0.8.tgz`. `preview` обслуживает reader
из `dist-book/`, обычно на `http://localhost:4173`.

Для другого проекта укажите путь относительно `packages/book-builder/`:

```sh
npm run build -w @active-book/book-builder -- ../../tests/fixtures/multipage-book
```

Reader — статическое браузерное приложение: размещайте весь `dist-book/` на HTTP/HTTPS,
включая `app/`, ресурсы и `vendors/dotlottie-player.wasm`. Открытие HTML через `file://`
не поддерживается. Production reader не требует Node.js на стороне читателя.

## Проверки

Сначала установите зависимости и соберите core по инструкции выше.

Команды выполняются из корня Editor.

| Команда | Назначение |
| --- | --- |
| `npm run check` | `typecheck` для workspace-исходников, `typecheck:test` для тестов, затем группа линтеров Common в текущей копии Editor |
| `lint:cycles` | Oxlint для циклов импортов в `apps/`, `packages/` и `tests/` |
| `lint:ts:check` / `lint:css:check` | ESLint для TS/TSX, JS/MJS в `tests/` и Stylelint для CSS/SCSS в `apps/`, `packages/` и `tests/`, без исправлений |
| `test:unit` | Vitest, Node.js, unit-тесты в apps/packages |
| `test:component` | React Testing Library и jsdom; без эмуляции настоящей геометрии/медиа |
| `test:browser` | Настоящий Chromium, Vitest Browser Mode |
| `test:scripts` | Проверки конфигурации ESLint, локальной ссылки Core и упаковки |
| `test:runtime` | Интеграция редактора, сборщика и production reader в Chromium |
| `test:media:runtime` / `test:media:workflow` | Медиа в reader и полный workflow редактора |
| `test:tgz:workflow` | Импорт TGZ-библиотек и сборка reader |
| `test:all` | Восемь наборов, перечисленных выше, по группам из [testAll.mjs](scripts/testAll.mjs) |
| `test` / `test:coverage` | Три проекта Vitest / отчёты V8 в coverage; отдельные Node workflows сюда не входят |
| `test:ci` | Те же Vitest-проекты, coverage и JUnit; CI как сервис не настроен |

Тесты запускаются отдельно от локального `check`. `lint:ts`, `lint:css`
и `lint-staged` используют те же маски для автоматических исправлений. Общий `check` из Common охватывает `test:runtime`,
но оставляет `test:media:runtime`, `test:media:workflow` и `test:tgz:workflow`
локальному `test:all` или отдельному запуску.

Browser suites требуют установленного Chromium:

```sh
npx playwright install chromium
npm run test:browser
npm run test:runtime
```

Linux: при отсутствии системных библиотек используйте `npx playwright install --with-deps chromium`.
Если браузер уже установлен, можно задать путь (POSIX shell):

```sh
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:browser
```

PowerShell:

```powershell
$env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH = 'C:\path\to\chrome.exe'
npm run test:browser
Remove-Item Env:PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
```

При ошибке загрузки браузера не заменяйте browser suite на jsdom.
`test:all` запускает runtime/build workflows последовательно: они могут писать один `dist-book/`.
Не запускайте эти workflows одновременно вручную. Тесты UI-проектов находятся в apps/packages,
их APIs импортируются из `vitest`; Node-инфраструктура находится в корневом `tests/`.

## Структура

- `apps/editor/` — UI редактора, TipTap, проекты, эффекты и предпросмотр.
- `apps/book-runtime/` — исходники production reader.
- `packages/book-builder/` — подготовка документа, CLI, Vite-сборка и dev-server API.
- `example-book/` — небольшой демонстрационный проект и готовая тестовая библиотека.
- `tests/` — интеграционные сценарии, фикстуры и инфраструктура.
- `scripts/` — упаковка core и координация тестов.
- `dist-book/`, `apps/editor/dist/` — генерируемые результаты, не исходники.

В проекте нет нового общего workspace для соседних репозиториев: используются только
существующие workspaces editor и локальные npm-зависимости.

[Модель многостраничной книги](docs/multipage-books.md),
[интеграционные тесты эффектов](tests/editor-effects/README.md),
[DOM-регионы и история решений](docs/story-regions-finalization.md).
Технические отчёты экспериментов сохранены как история реализации; их старые версии
пакетов и результаты прогонов не являются инструкцией актуальной установки.
[Общие соглашения](https://github.com/KrimsonKing1337/active-book-common/blob/main/CODING_CONVENTIONS.md), [инструкции для агентов](AGENTS.md).

### Аудио в проекте и собранной книге

Аудио хранится в общей коллекции `book.effects` в `book.json`. Область действия
редактируется в каталоге и сохраняется как набор ID страниц. При удалении
страницы её ID удаляется из назначений. Builder преобразует назначения
в позиционные интервалы для `audioEffects` собранной книги.
[Каталог, операции со страницами и проверка ресурсов](docs/multipage-books.md).

Редактор запускает предпрослушивание выбранного файла вручную. Относительная
громкость задаётся от 0 до 200%, по умолчанию 100%. Значение можно менять прямо
во время предпрослушивания. Усиление использует Web Audio, а в HTML5 Audio звук
ограничен 100% с сохранением авторского значения. Чтобы проверить
авторские задержки, остановку и переходы, соберите и откройте книгу в reader.
Для прямого входа задайте `?page=<ID>`.

[Модель и примеры авторского аудио](https://github.com/KrimsonKing1337/active-book-types/blob/main/docs/audio-effects.md)

[Воспроизведение в reader и примеры в аудиолаборатории](https://github.com/KrimsonKing1337/active-book-core/blob/main/docs/book-audio.md)
