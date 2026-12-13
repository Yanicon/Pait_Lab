export const STEPS = {
  gift: { name: 'Подарок и цена', fields: 1, note: 'Выбранный подарок и его стоимость.' },
  stock: { name: 'Наличие', fields: 1, note: 'Подтверждение наличия подарка.' },
  login: { name: 'Вход в аккаунт', fields: 3, note: 'Создание аккаунта не обязательно для гостя.', noise: 2 },
  email: { name: 'Контакты', fields: 2, note: 'Телефон и почта для связи по заказу.' },
  email2: { name: 'Повтор контактов', fields: 2, note: 'Те же контакты запрашиваются повторно.', noise: 3 },
  address: { name: 'Адрес получателя', fields: 4, note: 'Улица, дом, квартира и получатель.' },
  pickup: { name: 'Пункт выдачи', fields: 2, note: 'Район и пункт самовывоза.' },
  date: { name: 'Дата доставки', fields: 2, note: 'Свободные дни для выбранного адреса или пункта.' },
  slot: { name: 'Интервал', fields: 1, note: 'Время внутри выбранного дня.' },
  message: { name: 'Открытка', fields: 1, note: 'Подпись к подарку.' },
  wrap: { name: 'Новогодняя упаковка', fields: 1, note: 'Выбор упаковки.' },
  upsell: { name: 'Витрина допродаж', fields: 2, note: 'Отдельный экран с необязательными товарами.', noise: 2 },
  survey: { name: 'Опрос на кассе', fields: 3, note: 'Не относится к оформлению заказа.', noise: 3 },
  promo: { name: 'Промокод', fields: 1, note: 'Нужен, если сценарий обещает скидку.' },
  terms: { name: 'Условия доставки', fields: 1, note: 'Стоимость, ограничения или условия возврата.' },
  review: { name: 'Проверка заказа', fields: 1, note: 'Итоговая сумма и последний просмотр данных.' },
  pay: { name: 'Оплата', fields: 3, note: 'Выбор способа и подтверждение платежа.' },
  done: { name: 'Заказ принят', fields: 1, note: 'Номер заказа и подтверждение результата.' },
  tracking: { name: 'Отслеживание', fields: 1, note: 'Информация о том, где следить за доставкой.' },
} as const;

export type UXStep = keyof typeof STEPS;
export type UXFlow = UXStep[][];
type PersonaKey = 'mobile' | 'guest' | 'careful' | 'rush' | 'family';
export const PERSONAS = {
  mobile: { name: 'Покупатель с телефона', detail: 'Работает одной рукой: перегруженные экраны повышают риск ошибки.', speed: 1.2, screen: 5, noise: 3, fields: 2 },
  guest: { name: 'Гость магазина', detail: 'Не хочет заводить аккаунт или вводить контакты дважды.', speed: 1, screen: 7, noise: 4, fields: 1 },
  careful: { name: 'Осторожный покупатель', detail: 'Важны понятная цена, даты и проверка заказа до списания.', speed: 1.25, screen: 5, noise: 2, fields: 2 },
  rush: { name: 'Покупатель в спешке', detail: 'Считает каждый лишний экран; короткие блоки переносит легче.', speed: 1.45, screen: 9, noise: 3, fields: 1 },
  family: { name: 'Семейный заказ', detail: 'Важно не перепутать несколько параметров доставки и оформления.', speed: 1.1, screen: 6, noise: 2, fields: 2 },
} as const;

const ORDER: readonly [UXStep, UXStep][] = [
  ['gift','stock'], ['gift','wrap'], ['gift','message'], ['gift','promo'],
  ['address','date'], ['pickup','date'], ['date','slot'],
  ['gift','review'], ['stock','review'], ['email','review'], ['address','review'], ['pickup','review'],
  ['date','review'], ['slot','review'], ['message','review'], ['wrap','review'], ['promo','review'], ['terms','review'],
  ['review','pay'], ['pay','done'], ['done','tracking'],
];
const SEPARATE = new Set<UXStep>(['review','pay','done']);
const fields = (steps: UXStep[]) => steps.reduce((n, k) => n + STEPS[k].fields, 0);
const isolated = (steps: UXStep[]) => steps.some(s => SEPARATE.has(s));
export function canMerge(a: UXStep[], b: UXStep[]) { return !isolated(a) && !isolated(b) && a.length+b.length<=3 && fields([...a,...b])<=7; }
export function simulateUX(flow: UXFlow, personaKey: PersonaKey) {
  const who = PERSONAS[personaKey];
  const flat = flow.flat();
  const orderErrors = ORDER.flatMap(([before,after]) => flat.includes(before) && flat.includes(after) && flat.indexOf(before)>flat.indexOf(after) ? [`сначала «${STEPS[before].name}», затем «${STEPS[after].name}»`] : []);
  const overload = flow.reduce((sum, group) => sum + Math.max(0, fields(group)-who.screen), 0);
  const noise = flat.reduce((sum,key) => { const step = STEPS[key]; return sum + ('noise' in step ? step.noise : 0); }, 0);
  const time = Math.round((flow.length*7+fields(flat)*who.fields+overload*4+noise*2+orderErrors.length*6)*who.speed);
  const risk = 3 + orderErrors.length*12 + overload*5 + noise*who.noise;
  const completion = Math.max(12, Math.min(98, Math.round(99-risk*.85-Math.max(0,time-48)*.24)));
  return { time, risk, completion, orderErrors, overload, screens: flow.length };
}

type Seed = { name: string; scenario: string; persona: PersonaKey; start: UXStep[]; model: UXFlow; hint: string; extras?: number };
export type UXLevel = Omit<Seed, 'extras'> & { id: string; chapter: number; required: UXStep[]; target: { time: number; risk: number }; perfect: { time: number; risk: number }; limit: number; par: number };
export const UX_CHAPTERS = ['Приём заказов', 'Сроки и маршруты', 'Компактное оформление', 'Условия и обещания', 'Покупатели и нагрузка', 'Рождественский финал'];

function minReferenceEdits(start: UXStep[], model: UXFlow) {
  const target = model.flat();
  const kept = start.filter(s => target.includes(s));
  const positions = kept.map(s => target.indexOf(s));
  // The already-ordered subsequence can stay put; every other step moves once.
  const lis: number[] = [];
  const longest = positions.map((v,i) => {
    let n=1;
    for(let j=0;j<i;j++) if(positions[j]<v) n=Math.max(n,1+(lis[j] ?? 0));
    lis[i]=n;
    return n;
  });
  const retained = Math.max(0,...longest);
  return start.length-retained+target.length-model.length;
}
const row = (name:string,scenario:string,persona:PersonaKey,start:string,model:string,hint:string,extras=2):Seed => ({
  name,scenario,persona,start:start.split(' ') as UXStep[],model:model.split(' ').map(g=>g.split('+') as UXStep[]),hint,extras,
});
const seeds: Seed[] = [
  row('Гость и подарок','Гость выбрал подарок и хочет оформить заказ без регистрации.','guest','gift login review pay done','gift review pay done','Удали шаг, который спрашивает не про заказ.'),
  row('Повторная почта','Нужны контакты для связи, но не два одинаковых экрана.','guest','gift email email2 review pay done','gift+email review pay done','Оставь одни контакты и объедини их с подарком.'),
  row('Итог до оплаты','Покупатель замечает сумму только после списания.','careful','gift pay review done','gift review pay done','Передвинь проверку заказа перед оплатой.'),
  row('Один добрый вопрос','Во время оформления не нужно собирать впечатления от магазина.','rush','gift survey email review pay done','gift+email review pay done','Опрос лучше убрать — сообщение о заказе важнее.'),
  row('Письмо из мастерской','К подарку нужна записка; отдельная витрина предлагает лишнее.','family','gift upsell message review pay done','gift+message review pay done','Соедини подарок с открыткой, а не с витриной.'),

  row('Куда едет курьер','Доступные даты зависят от адреса получателя.','mobile','gift date address review pay done','gift address date review pay done','Поставь ввод адреса перед выбором даты.'),
  row('Пункт под рукой','Сначала нужно понять, где забрать подарок; только потом выбирать день.','guest','gift date pickup login review pay done','gift pickup+date review pay done','Убери вход и собери пункт с датой в одном блоке.'),
  row('Окно после даты','Сначала день, потом доступный интервал доставки.','careful','gift slot date address review pay done','gift address date+slot review pay done','Адрес — предпосылка сразу для дня и интервала.'),
  row('Дом или пункт','Это курьерский заказ; отдельный пункт выдачи больше не нужен.','family','gift pickup email date address review pay done','gift+email address+date review pay done','Нужен только адрес получателя. Не назначай день раньше адреса.'),
  row('Маршрут автомобиля','Адрес, день, интервал и подтверждение должны остаться; не перегружай телефон.','mobile','gift slot address date login review pay done','gift address date+slot review pay done','День и интервал можно связать. Весь адрес туда добавлять не обязательно.'),

  row('Открытка и упаковка','Собери оформление подарка в один экран без отдельной витрины.','rush','gift message upsell wrap review pay done','gift+message+wrap review pay done','После удаления витрины объедини три коротких шага.'),
  row('Пункт и получатель','Не теряй контакты и место выдачи, но убери повтор контактов.','guest','gift email2 pickup email review pay done','gift pickup+email review pay done','Повтор контактов не заменяет основной шаг с контактами.'),
  row('Мобильная компактность','Упакуй короткие поля вместе, а длинный адрес покажи отдельно.','mobile','gift email address wrap review pay done','gift+email+wrap address review pay done','Упаковка короткая, адрес занимает четыре поля.'),
  row('Мини-касса','Гость спешит: оставить подарок, промокод и контакты.','rush','gift promo email survey review pay done','gift+promo+email review pay done','На одном экране помещаются три небольших шага.'),
  row('Тяжёлая анкета','Нужны подарок, адрес, контакты, дата и открытка. Не превращай экран в длинную анкету.','careful','gift address email date message login review pay done','gift+email+message address date review pay done','Если блок перегружен, лучше разделить, чем терять доверие.'),

  row('Скрытые условия','Покажи правила доставки до итоговой суммы и оплаты.','careful','gift review terms pay done','gift+terms review pay done','Условия должны влиять на решение до шага проверки.'),
  row('Обещанная скидка','Скидка — часть обещания покупателю. Не прячь промокод после оплаты.','guest','gift pay promo review done','gift+promo review pay done','Промокод нужен до расчёта суммы.'),
  row('Товар ещё на полке','Уточни наличие перед подведением итоговой суммы.','careful','gift review stock pay upsell done','gift+stock review pay done','Проверять склад после оплаты слишком поздно.'),
  row('Отслеживание после заказа','Оставь ссылку на доставку, но только после подтверждения заказа.','family','gift tracking email review done pay','gift+email review pay done tracking','Оплата, подтверждение и отслеживание идут по порядку.'),
  row('Условия под ёлкой','Покупатель уже оформляет доставку, нужны условия, адрес, дата и упаковка.','careful','gift terms wrap date address review login pay done','gift+terms+wrap address date review pay done','Удобнее читать условия рядом с подарком, а даты — после адреса.'),

  row('Телефон в очереди','В одной руке телефон, в другой пакеты. Сократи лишнее без тяжёлого экрана.','mobile','gift survey email address email2 date wrap review pay done','gift+email+wrap address date review pay done','Отдельный адрес снижает нагрузку на один экран, а повтор контактов не помогает.'),
  row('Минуты до закрытия','У покупателя мало времени. Удали шум, сохрани пункт и интервал.','rush','gift login pickup slot date email upsell review pay done','gift+email pickup+date+slot review pay done','У пунктов и времени общий контекст. Сначала день, потом интервал.'),
  row('Мелкий шрифт доверия','Осторожному покупателю нужны наличие, контакты и условия перед оплатой.','careful','gift stock email review terms survey pay done','gift+stock+terms email review pay done','Перенеси условия перед итоговой проверкой. Опрос не нужен.'),
  row('Открытки для семьи','Оставь подпись, упаковку и адрес, не запрашивая контакты дважды.','family','gift wrap email email2 address message review pay done','gift+wrap+message email address review pay done','Открытку и упаковку удобно проверять вместе.'),
  row('Новый гость и самовывоз','Гость бронирует подарок с промокодом и выбирает пункт.','guest','gift login pickup promo date email review pay survey done','gift+promo+email pickup+date review pay done','Оставь личные данные только там, где они нужны для самовывоза.'),

  row('Ледяной маршрут','Доставка по адресу с датой, интервалом и обязательными условиями.','mobile','gift slot terms upsell address email date review login pay done','gift+terms+email address date+slot review pay done','Не перегружай длинный адрес; интервал и день безопасно объединить.'),
  row('Ночной подарок','Последний заказ: наличие, промокод, упаковка, контакты и отслеживание.','rush','gift tracking stock upsell email wrap promo review login pay done','gift+stock+promo email+wrap review pay done tracking','Отслеживание переносится в конец, безусловные шаги оплаты остаются отдельно.'),
  row('Ясная цена','Покажи условия, подарок и скидку, сохрани адрес и дату.','careful','gift survey date address promo terms review upsell email pay done','gift+promo+terms email address date review pay done','Не объединяй адрес с множеством полей. Итоги подводим после условий и выбора даты.'),
  row('Ёлка, пункт и открытка','Семейный заказ: самовывоз, интервал, открытка и упаковка, без обязательной регистрации.','family','gift login slot pickup message wrap date email2 email review pay done','gift+message+wrap email pickup+date+slot review pay done','Сначала убери дубли и регистрацию. Затем свяжи время с пунктом.'),
  row('Последний рейс','Все обязательные обещания: наличие, контакты, адрес, дата, интервал, условия, скидка и отслеживание.','mobile','gift tracking login slot terms survey stock address date promo email email2 pay review done','gift+stock+promo terms+email address date+slot review pay done tracking','Работай группами: покупка, связь, адрес, время, подтверждение. Отслеживание только после завершения.'),
];

export const UX_LEVELS: UXLevel[] = seeds.map(({extras = 2,...s},i)=>{
  const m=simulateUX(s.model,s.persona), par=minReferenceEdits(s.start,s.model);
  return {...s, id:`level-${i+1}`, chapter:Math.floor(i/5), required:s.model.flat(),
    target:{time:m.time+8,risk:m.risk+3}, perfect:{time:m.time+1,risk:m.risk}, limit:par+extras, par};
});
export function rateUX(level: UXLevel, flow: UXFlow, edits: number) {
  const result=simulateUX(flow,level.persona);
  const missing=level.required.filter(k=>!flow.flat().includes(k));
  const ok=!missing.length&&!result.orderErrors.length&&result.time<=level.target.time&&result.risk<=level.target.risk&&edits<=level.limit;
  const perfect=result.time<=level.perfect.time&&result.risk<=level.perfect.risk&&edits<=level.par;
  return {result,missing,stars:ok?(perfect?3:edits<=level.par||result.time<=level.perfect.time?2:1):0};
}
