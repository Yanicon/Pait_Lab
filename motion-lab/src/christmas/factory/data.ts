export const capabilities = [
  'heading','search','identity','email','password','number','address','choice','consent','action','context','feedback','list','filter','steps','total','payment','loading','error','success','empty','support','switch','date','tracking','navigation','image','progress','divider',
] as const;
export type Capability = typeof capabilities[number];
export type Category = 'structure'|'forms'|'actions'|'states';
type CatalogueEntry = { id: string; label: string; category: Category; includes: readonly Capability[]; system?: number };
const c = (id: string, label: string, category: Category, includes: readonly Capability[], system?: number): CatalogueEntry => ({id,label,category,includes,system});
export const catalogue: readonly CatalogueEntry[] = [
  c('heading','Заголовок','structure',['heading']), c('banner','Верхняя плашка','structure',['heading','context']),
  c('card','Карточка','structure',['context']), c('tile','Плитка','structure',['context']),
  c('list','Список','structure',['list']), c('table','Таблица','structure',['list']), c('stepper','Степпер','structure',['steps']),
  c('tabs','Вкладки','structure',['navigation']), c('back','Назад','structure',['navigation']),
  c('summary','Сумма','structure',['total']), c('receipt','Чек','structure',['total','context']),
  c('preview','Превью','structure',['image']), c('progress','Прогресс','structure',['progress']),
  c('separator','Разделитель','structure',['divider']), c('timeline','Таймлайн','structure',['tracking']),
  c('lookup','Поиск','forms',['search']), c('user','Имя','forms',['identity']),
  c('email','Поле email','forms',['email']), c('password','Поле пароля','forms',['password']),
  c('phone','Поле телефона','forms',['number']), c('number','Числовое поле','forms',['number']),
  c('address','Поле адреса','forms',['address']), c('address-select','Выбор адреса','forms',['address']),
  c('select','Список выбора','forms',['choice']), c('radio','Радиокнопки','forms',['choice']),
  c('checkbox','Флажок','forms',['consent']), c('filters','Фильтры','forms',['filter']),
  c('filters-chip','Чипы фильтров','forms',['filter']), c('calendar','Календарь','forms',['date']),
  c('date','Поле даты','forms',['date']), c('payment','Способ оплаты','forms',['payment']),
  c('payment-menu','Меню оплаты','forms',['payment']),
  c('cta','Основная кнопка','actions',['action']), c('action-link','Кнопка-ссылка','actions',['action']),
  c('support','Помощь','actions',['support']), c('faq','Аккордеон FAQ','actions',['support']),
  c('toggle','Переключатель','actions',['switch']), c('toggle-group','Группа настроек','actions',['switch']),
  c('note','Уведомление','states',['feedback']), c('alert','Баннер статуса','states',['feedback']),
  c('loader','Индикатор ожидания','states',['loading']), c('skeleton','Скелетон','states',['loading']),
  c('error','Ошибка','states',['error']), c('field-error','Ошибка у поля','states',['error']),
  c('success','Успех','states',['success']), c('success-page','Экран успеха','states',['success']),
  c('empty','Пустое состояние','states',['empty']), c('empty-card','Пустая карточка','states',['empty']),
  c('auth-kit','Набор «Вход»','forms',['email','password'],1),
  c('checkout-kit','Набор «Оплата»','forms',['payment','total'],1),
  c('track-kit','Набор «Доставка»','structure',['list','tracking','progress'],2),
  c('list-kit','Набор «Каталог»','structure',['search','filter','list'],2),
  c('form-kit','Набор «Анкета»','forms',['identity','email','consent','error'],3),
  c('status-kit','Набор «Состояния»','states',['loading','error','success'],3),
];
export const componentById = Object.fromEntries(catalogue.map(x=>[x.id,x]));
export const capTitles: Record<Capability,string> = {
  heading:'Заголовок',search:'Поиск',identity:'Имя',email:'Email',password:'Пароль',number:'Телефон или число',address:'Адрес',
  choice:'Выбор варианта',consent:'Согласие',action:'Главное действие',context:'Карточка или контекст',feedback:'Уведомление',
  list:'Список',filter:'Фильтр',steps:'Этапы',total:'Сумма',payment:'Оплата',loading:'Загрузка',error:'Ошибка',
  success:'Успех',empty:'Пустой экран',support:'Помощь',switch:'Переключатель',date:'Дата',tracking:'Отслеживание',
  navigation:'Навигация',image:'Превью',progress:'Прогресс',divider:'Разделитель',
};
export type Order = { id:string; title:string; story:string; required:readonly Capability[]; difficulty:0|1|2;
  layout:'stack'|'split'; spacing:8|16|24; mobile:boolean; accessible:boolean; priority:boolean };
const o = (id:string,title:string,story:string,required:readonly Capability[],difficulty:0|1|2,spacing:8|16|24=16,flags=''): Order =>
  ({id,title,story,required,difficulty,layout:flags.includes('s')?'split':'stack',spacing,mobile:flags.includes('m'),accessible:flags.includes('a'),priority:flags.includes('p')});
export const orders: readonly Order[] = [
  o('gift-list','Список подарков','Склад просит открыть текущий список и оставить путь к новой заявке.',['heading','list','action'],0),
  o('elf-name','Бейдж эльфа','На входе печатают бейдж. Нужно подписать его именем.',['heading','identity','action'],0,8),
  o('tree-calendar','Бронь ёлки','Гость выбирает один день для самовывоза ёлки.',['heading','date','action'],0,24),
  o('parcel-find','Найти посылку','Заявок слишком много: нужен поиск и видимый список результатов.',['heading','search','list'],0),
  o('hat-size','Размер колпака','Перед печатью ярлыка клиент выбирает один размер.',['heading','choice','action'],0,8),
  o('photo-reel','Открытки из цеха','Коллеги листают превью открыток. Нужен переход между группами.',['heading','image','navigation'],1,16,'s'),
  o('notice-storm','Снежное предупреждение','Уведомление должно объяснить, что поменялось у доставки, и куда нажать.',['heading','feedback','action'],0),
  o('toy-card','Карточка игрушки','Не забудьте иллюстрацию игрушки и главное действие после контекста.',['heading','image','context','action'],1,24,'s'),
  o('parade-faq','FAQ парада','Свяжите описание места встречи с блоком помощи.',['heading','context','support'],0),
  o('mistletoe-post','Список выдачи','Фильтр позволяет складу отличить готовые к выдаче посылки.',['heading','filter','list','feedback'],1),
  o('signin','Вход в штаб','Вход нужен по email и паролю; у ошибки должно быть своё состояние.',['heading','email','password','action','error'],1,16,'p'),
  o('reset-password','Забыли пароль','Эльф потерял пароль, но сохранил почту. Письмо нужно подтвердить состоянием успеха.',['heading','email','action','success'],1),
  o('elf-permit','Допуск на фабрику','Запишите имя, почту и согласие; одно из полей может быть заполнено неверно.',['heading','identity','email','consent','action','error'],2),
  o('paper-passes','Вход по приглашению','Подтвердите личность номером и покажите, как получить помощь.',['heading','number','action','support'],1,24),
  o('family-profile','Семейный профиль','Позовите родителей проверить условия перед отправкой заявки.',['heading','identity','email','consent','action'],1),
  o('pickup-route','Путь курьера','Дайте список точек выдачи, текущий прогресс и отслеживание.',['heading','list','tracking','progress'],1,16,'s'),
  o('coal-basket','Корзина Гринча','Цена и способ оплаты должны читаться до отправки.',['heading','context','total','payment','action'],2,24,'s'),
  o('digital-gifts','Каталог цифровых подарков','Нужны поиск, фильтры, список и отдельное пустое состояние.',['heading','search','filter','list','empty'],2),
  o('backup-gift','Запасной подарок','Пользователь выбирает второй вариант после подсказки о недоставке.',['heading','feedback','choice','action'],1),
  o('dispatch-progress','Поезд собирается','По шагам смотрим прогресс сборки и ждём ответ сервера.',['heading','steps','progress','loading'],1),
  o('pay-retry','Ошибка оплаты','Запуск операции, ожидание, ошибка и удачный повтор — четыре отдельных шага.',['heading','total','payment','action','loading','error','success'],2,16,'p'),
  o('empty-wishes','Пустая полка желаний','Вишлист пуст — покажите состояние и понятный путь добавить первое желание.',['heading','empty','action'],0),
  o('tracking-success','Доставлено снеговику','Отслеживание сменилось подтверждением, в нём есть помощь.',['heading','tracking','success','support'],1),
  o('batches-load','Ждём список партий','Список не должен выглядеть пустым, пока загружается.',['heading','list','loading','empty'],1),
  o('sleigh-alert','Сани задержались','Отметьте проблему и оставьте понятную связь с поддержкой.',['heading','feedback','error','support'],1),
  o('mobile-address','Адрес для мобильной доставки','В узком окне получатель заполняет адрес и выбирает способ доставки.',['heading','address','choice','action','error'],2,16,'mp'),
  o('mobile-search','Мобильная витрина','Нужны поиск, фильтры и список, который переходит в одну колонку.',['heading','search','filter','list','action'],2,8,'ms'),
  o('mobile-ticket','Билет на каток','Дата, оплата и подтверждение должны работать в одну колонку.',['heading','date','payment','action','success'],2,16,'m'),
  o('gift-notice','Настройки ёлки','На телефоне можно отключить уведомления о гирлянде и сохранить результат.',['heading','switch','feedback','action'],1,8,'m'),
  o('winter-menu','Меню для рукавиц','Переключение вкладок, крупные действия и видимый фокус.',['heading','navigation','context','action'],1,16,'ma'),
  o('event-signup','Запись на праздник','Поля с подписями, согласие и заметная подсказка об ошибке.',['heading','identity','email','consent','error','action'],2,16,'a'),
  o('accessible-timer','Процесс упаковки','Индикатор загрузки не заменяет текстовый статус.',['heading','loading','feedback','progress'],1,24,'a'),
  o('color-free','Статус без цвета','Ошибка и успех различаются содержанием, а не только оттенком.',['heading','error','success','action'],1,16,'a'),
  o('keyboard-map','Карта без мыши','Нужно найти локацию и выбрать карточку без указателя.',['heading','search','list','action'],1,8,'a'),
  o('software-list','Склад компонентов','Доступный список и понятная навигация через группы.',['heading','list','navigation','filter'],1,16,'a'),
  o('late-delivery','Доставка к полуночи','Контакт, адрес, время и подтверждение срочного заказа.',['heading','number','address','date','action','success'],2,16,'map'),
  o('guest-checkout','Оплата без аккаунта','Не требуйте регистрации: только заявка, сумма и отправка.',['heading','email','total','payment','action'],2,16,'mp'),
  o('sorting-night','Ночная сортировка','Табло разделено на данные и фильтры. Не забывайте возможность поиска.',['heading','search','list','filter','tracking'],2,16,'sa'),
  o('stock-zero','На складе пусто','Поддержка должна помочь, когда фильтр оставляет пустой список.',['heading','filter','list','empty','support'],1,8,'m'),
  o('team-settings','Настройки эльфов','Группы настроек, согласие, доступное подтверждение и сообщение об ошибке.',['heading','switch','consent','action','error','success'],2,24,'a'),
  o('receipt-winter','Чек новогоднего заказа','Проверьте сумму, этап операции и путь к помощи.',['heading','total','steps','support','success'],2,16,'a'),
  o('line-control','Панель начальника смены','Из ленты доступны текущий прогресс, уведомления и контроль подачи.',['heading','list','progress','feedback','switch','action'],2,24,'sa'),
  o('winter-final','Релиз перед боем курантов','Полный экран отправки: адрес, подтверждение, ошибки, загрузка, помощь.',['heading','address','loading','error','success','support','action'],2,16,'map'),
  o('post-recovery','Почта после сбоя','Исправьте email, восстановите ошибку поля и подтвердите отправку.',['heading','email','error','feedback','action','success'],2,16,'a'),
  o('vip-return','Международный возврат','Покупатель выбирает причину и путь компенсации; состояние не только цветом.',['heading','choice','total','action','loading','success'],2,16,'ma'),
  o('santa-legacy','Как было в прошлом году','Старый экран сохраняет навигацию и добавляет ясное отслеживание.',['heading','navigation','tracking','progress','support'],2,24,'s'),
];
export type EventKind = 'outage'|'hover'|'unlink'|'legacy'|'rewrite';
export type Shift = {title:string; seconds:number; orderIDs:readonly number[]; concurrent:number; spacing:number; deadline:number; goldMisses:number; thresholds:readonly [number,number,number]; events: readonly {at:number; kind:EventKind}[]; brief:string};
export const shifts:readonly Shift[]=[
  {title:'Первый рабочий день',seconds:120,orderIDs:[0,1,2,3],concurrent:1,spacing:19,deadline:45,goldMisses:0,thresholds:[260,440,590],events:[],brief:'Кнопки и поля. Сдайте первый бриф до закрытия почты.'},
  {title:'Фабрика компонентов',seconds:150,orderIDs:[4,5,6,7,8],concurrent:2,spacing:16,deadline:49,goldMisses:0,thresholds:[390,695,920],events:[{at:22,kind:'hover'}],brief:'Карточки и уведомления. QA может вернуть новую просьбу.'},
  {title:'Первые заказы',seconds:180,orderIDs:[9,10,11,12,13,14],concurrent:2,spacing:17,deadline:62,goldMisses:0,thresholds:[680,1200,1580],events:[{at:33,kind:'outage'}],brief:'Формы авторизации и состояния результата.'},
  {title:'Дизайн-система',seconds:180,orderIDs:[15,16,17,18,19,9,10],concurrent:3,spacing:14,deadline:61,goldMisses:1,thresholds:[860,1540,2010],events:[{at:31,kind:'unlink'}],brief:'Составные блоки экономят место, но правила QA те же.'},
  {title:'Много состояний',seconds:210,orderIDs:[20,21,22,23,24,17,6,10],concurrent:3,spacing:13,deadline:65,goldMisses:1,thresholds:[930,1670,2200],events:[{at:35,kind:'legacy'},{at:62,kind:'hover'}],brief:'Загрузка, пустота, ошибка, успех: не перепутайте сигналы.'},
  {title:'Мобильный релиз',seconds:210,orderIDs:[25,26,27,28,29,21,12,20],concurrent:3,spacing:12,deadline:66,goldMisses:1,thresholds:[1180,2100,2760],events:[{at:28,kind:'rewrite'},{at:56,kind:'outage'}],brief:'Мобильные заказы требуют адаптива. В широком экране нужна своя сетка.'},
  {title:'Доступность',seconds:240,orderIDs:[30,31,32,33,34,25,26,29,28],concurrent:4,spacing:11,deadline:68,goldMisses:1,thresholds:[1240,2240,2950],events:[{at:21,kind:'unlink'},{at:61,kind:'legacy'}],brief:'Контраст, подписи и фокус становятся обязательными.'},
  {title:'Перегруженный конвейер',seconds:240,orderIDs:[35,36,37,38,39,20,25,27,31,32,34],concurrent:5,spacing:9,deadline:70,goldMisses:1,thresholds:[1800,3250,4260],events:[{at:18,kind:'outage'},{at:48,kind:'hover'},{at:75,kind:'rewrite'}],brief:'Входящие заявки не ждут. Пока один заказ в QA, соберите другой.'},
  {title:'Все ушли в отпуск',seconds:270,orderIDs:[40,41,43,44,45,33,20,36,25,31,34,27],concurrent:5,spacing:12,deadline:92,goldMisses:1,thresholds:[2010,3630,4790],events:[{at:22,kind:'unlink'},{at:51,kind:'outage'},{at:91,kind:'legacy'}],brief:'На смене меньше станций. Обновляйте приоритет, пока эльфы в отпуске.'},
  {title:'30 декабря, 18:59',seconds:300,orderIDs:[42,45,44,38,30,37,41,35,20,43,25,17,36,34],concurrent:5,spacing:8,deadline:76,goldMisses:0,thresholds:[2750,5000,6550],events:[{at:21,kind:'hover'},{at:42,kind:'outage'},{at:65,kind:'rewrite'},{at:91,kind:'unlink'},{at:116,kind:'legacy'}],brief:'Все станции, все типы станков и дедлайнов. До курантов один релиз.'},
];
export const upgrades = {
  layout:{title:'Auto Layout',detail:'Сборка быстрее на 10% за уровень.'},
  system:{title:'Design System',detail:'Открывает составные блоки из 2–4 требований.'},
  qa:{title:'Эльф-тестировщик',detail:'QA быстрее на 15% за уровень.'},
  belt:{title:'Второй конвейер',detail:'+1 параллельный слот на уровень, не более 5.'},
  pack:{title:'Умная упаковка',detail:'Упаковка быстрее; с 3 уровня стартует сама после QA.'},
  coffee:{title:'Кофемашина',detail:'Раз в смену удваивает скорость всех станций на 10/15/20 с.'},
} as const;
export type Upgrade = keyof typeof upgrades;
export const prices=[20,40,70] as const;
export const orderPoints=[100,150,250] as const;
export const orderGears=[5,8,12] as const;
