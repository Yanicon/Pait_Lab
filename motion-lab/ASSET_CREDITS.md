# PAIT Lab: Christmas Release — источники графики и звука

## Оригинальный Christmas 3D Asset Kit

Источник оригинального набора `public/christmas/art/*.webp` — геометрия, освещение и материалы в `tools/christmas-art/render.py`. Источники более поздних сцен указаны отдельно. Это объемные сцены, отрендеренные локально в Blender (Cycles), а не фотографии, сторонние изображения, коммерческие персонажи или эмодзи. Автор: PAIT Lab Christmas Release (процедурная работа для проекта). Дата: 13 декабря 2026 года. Сторонних лицензий, загрузок или требований об атрибуции нет. Не означает выдачу новой лицензии на материалы или бренд PAIT Lab: применяются условия репозитория.

Для браузера используется 2.5D: ортографические слои WebP с прозрачностью, общим светом и единой сезонной палитрой. Интерактивные объекты (главная ёлка, локации, персонажи, транспорт и предметы) поставляются отдельно от фона, чтобы двигаться и менять состояние без перерендера статичного окружения. Маски и игровые коллизии задаёт код, не изображения. Каждая сцена оптимизируется до WebP, среда выполнения не требует Blender или WebGL.

| Путь под `public/christmas/art/` | Содержание / особенности |
| --- | --- |
| `world.webp` | 1440 × 900: единая снежная диорама с площадью, фонарями, прудом, дорожками, рельсами и хвойным лесом |
| `santa-hq.webp`, `ux-station.webp`, `factory.webp`, `airfield.webp`, `production.webp` | Штаб, вокзал, фабрика, аэродром и офис разработки; у каждого свой силуэт и архитектура |
| `tree-0.webp`…`tree-4.webp`, `pine.webp` | Пять состояний ёлки с общим положением корня; дополнительная хвоя |
| `santa.webp`, `elf.webp`, `designer.webp`, `developer.webp`, `analyst.webp`, `stakeholder.webp`, `support.webp`, `courier.webp`, `test-elf.webp`, `conductor.webp`, `snowman.webp`, `reindeer.webp` | Двенадцать оригинальных персонажей. Собственный дизайн и пропорции |
| `santa-office.webp`, `ux-railway.webp`, `factory-floor.webp` | Три пространственные сцены, 920 × 420 до компрессии |
| `train.webp`, `wagon.webp`, `sleigh.webp`, `truck.webp` | Отдельные модели транспорта |
| `snowbank.webp`, `stone.webp`, `cloud.webp`, `lantern.webp`, `garland.webp`, `wreath.webp` | Снежный рельеф, туман, фонари и растяжки |
| `conveyor.webp`, `packager.webp` | Производственные станции |
| `station-0.webp`…`station-14.webp` | Пятнадцать станций с тремя архитектурными профилями и пятью материалами |
| `biome-0.webp`…`biome-6.webp` | Семь сцен полёта: отдел, лес, болото аналитики, разработка, горы Legacy, согласования, Production |
| `bat-0.webp`…`bat-5.webp`, `plane.webp`, `skin-0.webp`…`skin-4.webp` | Шесть бит, летящий макет и пять его цветов; косметика не меняет коллизию |
| `gift.webp`, `coin.webp`, `star.webp`, `coffee.webp`, `spring.webp`, `shield.webp` | Посылки и активные предметы; звезда также используется в прогрессе |
| `obstacle-0.webp`…`obstacle-8.webp` | Девять препятствий и препятствующих персонажей |
| `decor-0.webp`…`decor-19.webp` | 20 праздничных моделей: подарки, шары, керамические звёзды и бирки |
| `badge-0.webp`…`badge-23.webp`, `trophy.webp` | 24 керамические медали и кубок. Индексы медалей совпадают с порядком достижений в ТЗ |

Ранее существовавшие файлы `public/winter/` не изменялись. Их атрибуция сохранена в `public/winter/ASSETS.md`.

## Звуки

| Путь | Источник, лицензии и изменения |
| --- | --- |
| `src/christmas/audio.ts` | 16 оригинальных коротких эффектов и одна оригинальная сезонная петля, синтезируемые Web Audio в браузере (PAIT Lab Christmas Release, 13 декабря 2026 года). Нет загруженных записей или чужих мелодий; нет сторонних лицензий или запросов. Звук начинает играть только после действия пользователя. |

## Воспроизведение

Из каталога `motion-lab`, с Blender 4.3+, Pillow, NumPy и SciPy:

```sh
blender -b -t 7 --python tools/christmas-art/render.py -- /tmp/pait-renders
python tools/christmas-art/pack.py /tmp/pait-renders public/christmas/art
python tools/christmas-art/validate.py public/christmas/art
```

Можно передать список имён после каталога назначения (например, `world santa-hq tree-0`), чтобы перерендерить только их. Blender-файл не нужен: генератор содержит исходную геометрию, палитру, камеры и свет. PNG — временные полноразмерные пассы; добавлять их в репозиторий не требуется. Набор содержит 133 WebP. После сборки и установки Playwright/Chromium можно проверить декодирование под подкаталогом GitHub Pages: `node tools/christmas-art/verify-browser.mjs`.

## Poly Haven: карты материалов зимней сцены

| Материал | Автор и источник | Использование |
| --- | --- | --- |
| Snow 02 | Rob Tuytel · [Poly Haven](https://polyhaven.com/a/snow_02) | Цвет снега долины и площади, карта нормалей снега на площади |
| Oak Wood Planks | Dimitrios Savva · [Poly Haven](https://polyhaven.com/a/oak_wood_planks) | Дубовые стойки фонарей, пол и деревянная отделка дома Санты; карта шероховатости на площади |
| Snowy Forest Path 02 | Oliksiy Yakovlyev · [Poly Haven](https://polyhaven.com/a/snowy_forest_path_02) | Освещение и отражения площади, без замены её фона |

Материалы опубликованы по лицензии [CC0](https://polyhaven.com/en/license).
Локальные версии в `public/christmas/materials/` сжаты до WebP (256–512 px), оттенок снега адаптирован к палитре города. Браузер загружает файлы с сайта PAIT Lab, а не с Poly Haven. В цветовых играх эти материалы не загружаются.

Карта освещения уменьшена до 512 × 256 с усреднением в линейном свете. Формат Radiance HDR и динамический диапазон сохранены.

### Night village (web edition)
The approved PAIT Lab Blender Cycles scene is baked into desktop and portrait plates, using the same orthographic world projection in the browser. Locomotive and wagon angle sprites are rendered from the actual Blender train. The live web route uses 450 paired rail samples extracted from the Blender scene. Textures and lighting are baked into the village, not fetched at runtime. The earlier lighter village stays available as a fallback if a night plate fails to load.

- [Kenney Holiday Kit](https://kenney.nl/assets/holiday-kit), CC0 1.0: bench, sled, reindeer, snowmen and presents.
- [Snow 02](https://polyhaven.com/a/snow_02) and [Snowy Forest Path 02](https://polyhaven.com/a/snowy_forest_path_02), Poly Haven, CC0 1.0: valley snow and HDR reflections. Village architecture, people, render, projection and train modeled for PAIT Lab.

The clean desktop and portrait plates are re-rendered from the same night-village Blender scene with the same camera calibration. Cycles uses 104 and 96 maximum samples respectively with Open Image Denoise on the beauty, albedo and normal passes. The live train, rails, destinations and world-to-screen coordinates are unchanged.


## Ночная гостиная Санты и Figma Airlines

Фоны `santa-cabin-night-wide.webp` и `santa-cabin-night-tall.webp` отрендерены в Blender Cycles с OIDN. В гостиной и за окном использована модель елей из ночной деревни; текстура дуба и зимнее освещение взяты из Poly Haven (CC0). Текст открытки остаётся в HTML.

Объекты `public/christmas/night-airlines/profile` отрендерены из той же сцены Blender Cycles строго сбоку, ортографической камерой без наклона. В Figma Airlines они отрисовываются отдельно в игровом пространстве, а самолёт остаётся интерактивной моделью. Источники и команда рендера перечислены в README набора.

## Зацикленная обложка курса

Оригинальная 3D-сцена PAIT Lab в Blender Cycles: керамический шар, мягкий студийный свет и непрерывная траектория в форме восьмёрки. Визуальный референс движения: [Infinity Interface 3D Animation](https://dribbble.com/shots/26875192-Infinity-Interface-3D-Animation), Tridimensi. Сторонние кадры и звук не используются. Исходная геометрия, освещение и движение в scripts/render-course-cover.py. Веб-ролики без звука, с WebP-кадром для режима уменьшенного движения.
