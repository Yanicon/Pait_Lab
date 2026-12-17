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

### Ночная деревня

Широкая и портретная подложки карты отрендерены в Blender 5.3.1 / Cycles с Open Image Denoise. Используется та же ортографическая калибровка: четыре входа и 450 пар точек рельсов сохранены. Поезд в движении, Санта, дети, животные и ларьки отрисовываются отдельно в игровом слое, а не в фоне.

- [Kenney Holiday Kit](https://kenney.nl/assets/holiday-kit), CC0: отдельные декоративные объекты исходной деревни (сани, подарки, снеговики, олени, лавочки).
- [Snow 02](https://polyhaven.com/a/snow_02), CC0: цвет и карта нормалей снега.
- [Oak Wood Planks](https://polyhaven.com/a/oak_wood_planks), CC0: фактура фасадов, наличников и шпал.
- [Snowy Forest Path 02](https://polyhaven.com/a/snowy_forest_path_02), CC0: свет и отражения; HDRI не виден в кадре.

Веб-атлас `public/christmas/night/festival-atlas.webp` содержит 40 кадров персонажей, животных, снеговика, ларьков и предметов, также отрендеренных в Cycles. Браузер загружает подготовленные файлы с сайта PAIT Lab. Трёхмерная карта предыдущей версии остаётся запасным вариантом при ошибке загрузки ночной подложки.

Девять поз оленя и зайца обновлены в Blender 5.3.1 / Cycles с геометрией короткой шерсти. Атлас `train-night-64.webp` содержит по 64 ракурса локомотива и двух видов вагонов с прежней камерой и точкой опоры; `train-night.webp` остаётся резервом.

Короткий сигнал паровоза `public/christmas/night/train-whistle.mp3` записал Joseph Sardin: [Hiss of steam train #6](https://bigsoundbank.com/hiss-of-steam-train-6-s3017.html), CC0. Запись сведена в моно, уровень приглушён; в случае ошибки загрузки используется синтезированный сигнал.

## Ночная гостиная Санты и Figma Airlines

Гостиная Санты отрендерена в Blender Cycles с OIDN. `room-cycles.webp` — неподвижный кадр; `welcome-user.mp4` — вступление, `milk-cookie-loop.mp4` — бесшовный цикл с молоком и печеньем. Оба видео без звуковой дорожки. Текст двадцати открыток остаётся в HTML, авторские фарфоровые иллюстрации хранятся отдельно в `cards/`.

В приветствии (`welcome-voice-user.mp3`) используется предоставленная владельцем PAIT Lab запись реплики. Предыдущий дубль (`welcome-voice.mp3`, сейчас не используется) был синтезирован голосом Alexandr из [Silero V5 CIS Base](https://github.com/snakers4/silero-models), [лицензия для набора CIS](https://github.com/snakers4/silero-models/blob/master/LICENSE_CIS) (MIT). В новом приветствии используется смешок [Freesound / giddster, запись №336533](https://freesound.org/people/giddster/sounds/336533/) (CC0). В прежнем дубле использовалась запись Jody Bruchon [Voices - male laughter - mild chuckles.wav](https://freesound.org/people/jodybruchon/sounds/459455/) (CC0). Звуковая дорожка отделена от видео для управления звуком и защиты от повтора в цикле. Субтитры показываются в интерфейсе, а не вшиты в кадр.

Объекты `public/christmas/night-airlines/profile` отрендерены из той же сцены Blender Cycles строго сбоку, ортографической камерой без наклона. В Figma Airlines они отрисовываются отдельно в игровом пространстве, а самолёт остаётся интерактивной моделью. Источники и команда рендера перечислены в README набора.

## Обложка курса и превью тем

«Ember»: оригинальная серия PAIT Lab, Blender 5.3.1, Cycles CPU и Open Image Denoise. Геометрия, освещение, материалы и анимация заданы в `scripts/render-course-cover.py`. Референс палитры и вертикального движения: [A futuristic 3D interface animation](https://dribbble.com/shots/27487679-A-futuristic-3D-interface-animation-created-entirely-in-Spline) студии Harddy Lab. Сторонние кадры и модели не используются.

В `public/editorial/` находятся зацикленные видео без звука (MP4 и WebM, 720 × 416, 5 с, 24 кадра/с), статичный WebP для режима уменьшенного движения и набор `ember/` с шестью обложками тем. Для сборки сайта рендер не требуется.

Кнопки «Учиться» идут сверху вниз по передней дуге колеса. Базовый цвет материала кнопок, задника и среды — #212121. Белый свет слева и отдельная подсветка фона нейтральны, оранжевый прожектор справа подсвечивает только поверхность кнопок. Рельеф и блики: [Blue Metal Plate, Poly Haven](https://polyhaven.com/a/blue_metal_plate) ([CC0](https://polyhaven.com/license)), [Roughness](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_rough_1k.jpg) и [Normal OpenGL](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_nor_gl_1k.jpg), 1K. Карта цвета не используется. Объёмная надпись: [Inter Bold](https://rsms.me/inter/), SIL Open Font License 1.1. Для повторного рендера переменная `PAIT_INTER_BOLD` задаёт путь к TTF с кириллицей.

## Новогодняя музыка на карте

В «Праздничной карте» есть дополнительный инструментальный плейлист. Он выключен по умолчанию, играет только в городе после взаимодействия и останавливается в играх и на скрытой вкладке. Эффекты оставлены отдельным переключателем.

| Запись | Автор и оригинал | Лицензия |
| --- | --- | --- |
| Wintery loop | Emma_MA · [OpenGameArt](https://opengameart.org/content/wintery-loop) | CC0 1.0 |
| Through the Snow | Cleyton Kauffman · [OpenGameArt](https://opengameart.org/content/snow-theme) | CC0 1.0 |
| Winter Wind | wipics · [OpenGameArt](https://opengameart.org/content/winter-wind) | CC0 1.0 |

[CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). Версии в `public/christmas/music/` перекодированы в MP3, громкость выровнена, добавлены короткие затухания при смене записи. Список автора, оригинала и лицензии доступен в меню карты; музыкальные файлы загружаются с сайта PAIT Lab после включения.

## Упряжка Санты на карте
`santa-flyby-team.webp` и `santa-flyby-gifts.webp` созданы для PAIT Lab в Blender 5.3.1 / Cycles из 3D-сцены города. Для пролёта использованы модели оленей, дубовые сани, шейдеры, HDRI и камера карты. Сцена пролёта, анимация упряжи и персонаж Санты собраны отдельно.

### Звуки гостиной Санты
В `public/christmas/santa/fire-crackle.mp3` и `cat-purr.mp3` используются оригинальные процедурные записи PAIT Lab без сторонних сэмплов. Оба монофонических зацикленных источника воспроизводятся раздельно, с панорамой камина справа и кота слева, и приглушаются под существующей репликой Санты. В мурчании усилены средние гармоники, чтобы оно было слышно на небольших динамиках; треск камина оставлен тише и смягчён от резких высокочастотных щелчков. Воспроизведение гостиной не смешивается с музыкой карты. Воспроизводимый офлайн-генератор: `python scripts/santa_soundscape.py public/christmas/santa` (NumPy, SciPy и FFmpeg); сайт эти зависимости не загружает.
