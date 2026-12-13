import type { Graph, Kind, Level, Move, Pattern, Role, Track } from './engine';

type NodeSeed=Kind|[Kind,number,number];
const line=(path:string,role?:Role):Track[]=>{
  const ids=path.split('>');
  return ids.slice(1).map((to,i)=>({from:ids[i],to,role}));
};
function field(entries:NodeSeed[],edges:Track[]):Graph{
  return {nodes:entries.map((entry,i)=>{
    const [kind,x,y]=typeof entry==='string'?[entry,Math.round(9+i*82/(entries.length-1)),51]:entry;
    return {id:kind,kinds:[kind],x,y,patterns:[]};
  }),edges};
}
const link=(from:string,to:string,role?:Role):Move=>({type:'link',edge:{from,to,role}});
const unlink=(from:string,to:string,role?:Role):Move=>({type:'unlink',edge:{from,to,role}});
const rm=(id:string):Move=>({type:'remove',id});
const improve=(id:string,pattern:Pattern):Move=>({type:'pattern',id,pattern});
const merge=(from:string,to:string):Move=>({type:'merge',from,to});

export const UX_LEVELS: Level[] = [
  {
    name:'Отправить письмо',brief:'Письмо уже адресовано Деду Морозу. Очередь в бюро печатей не добавляет ценности: проведи прямой рельс после письма или убери ненужную станцию.',
    seed:1437,population:60,arrival:.69,roles:['local'],needs:{local:['letter']},
    graph:field([['start',9,54],['letter',32,54],['stamp',61,32],['finish',91,54]],line('start>letter>stamp>finish')),
    patterns:[],threshold:[65,85,25,4],budget:7,reference:[rm('stamp'),link('letter','finish')],
  },
  {
    name:'Выбрать подарок',brief:'Точный поиск полезен не всем. Дай покупателям короткий путь от каталога к выбору и при желании обучи проводника объяснять карточки.',
    seed:2727,population:64,arrival:.81,roles:['local'],needs:{local:['catalog','gift']},
    graph:field([['start',8,52],['catalog',30,52],['search',53,30],['gift',70,52],['finish',91,52]],line('start>catalog>search>gift>finish')),
    patterns:['hint'],threshold:[65,85,30,6],budget:9,reference:[link('catalog','gift'),improve('gift','hint')],
  },
  {
    name:'Зарегистрироваться',brief:'Для доставки обязательны контакты, но не учётная запись и SMS. Поставь гостевой маршрут, сохрани регистрацию как вариант или убери её совсем.',
    seed:3355,population:73,arrival:.76,roles:['local'],needs:{local:['email']},
    graph:field([['start',8,54],['login',30,38],['sms',52,30],['email',72,55],['finish',92,54]],line('start>login>sms>email>finish')),
    patterns:['hint','fill'],threshold:[60,80,35,7],budget:10,reference:[rm('login'),rm('sms'),link('start','email'),improve('email','fill')],
  },
  {
    name:'Заказать подарок',brief:'Оплата стоит до адреса и проверки: любой финиш общего пути недействителен. Собери действующий маршрут с адресом, итогом, оплатой и доставкой.',
    seed:4321,population:78,arrival:1.55,roles:['local'],needs:{local:['gift','address','review','pay','delivery']},
    graph:field([['start',8,53],['gift',21,36],['address',37,67],['review',50,31],['pay',63,66],['delivery',77,38],['finish',92,53]],
      line('start>gift>pay>address>review>delivery>finish')),
    patterns:['hint','fill','save','capacity'],threshold:[65,85,40,10],budget:14,
    reference:[unlink('gift','pay'),unlink('review','delivery'),unlink('pay','address'),link('gift','address'),link('review','pay'),link('pay','delivery'),improve('address','fill'),improve('pay','fill')],
  },
  {
    name:'Вернуть подарок',brief:'Возвраты должны идти от заявки к возмещению. Проложи обход долгой поддержки, а обратную ветку исходной линии можно использовать как запасную.',
    seed:5411,population:84,arrival:1.20,roles:['local','pickup'],needs:{local:['return','refund'],pickup:['return','refund']},
    graph:field([['start',8,55],['support',28,30],['return',47,57],['form',65,31],['refund',77,60],['finish',93,54]],
      [...line('start>support>return>form>refund>finish'),...line('return>support')]),
    patterns:['hint','save','capacity'],threshold:[60,80,45,10],budget:13,
    reference:[link('start','return'),link('return','refund'),improve('refund','hint'),improve('return','capacity')],
  },
  {
    name:'Несколько подарков',brief:'Обычному заказу не нужно разделение подарков, а самовывозу с двумя получателями — нужно. Построй два действительных пути, не смешивая аудитории.',
    seed:6943,population:92,arrival:1.67,roles:['local','pickup'],needs:{local:['catalog','gift','address','pay'],pickup:['catalog','gift','bundle','pickup','pay']},
    graph:field([['start',8,56],['catalog',21,56],['gift',36,55],['bundle',51,28],['pickup',66,29],['address',59,73],['pay',78,56],['finish',92,55]],
      [...line('start>catalog>gift>bundle>address>pay>finish')]),
    patterns:['hint','fill','save','capacity'],threshold:[60,80,50,12],budget:16,
    reference:[unlink('gift','bundle'),unlink('bundle','address'),link('gift','address','local'),link('gift','bundle','pickup'),link('bundle','pickup','pickup'),link('pickup','pay','pickup'),improve('pay','capacity'),improve('address','fill')],
  },
  {
    name:'Семейный аккаунт',brief:'Взрослый может купить сразу, ребёнок должен получить согласие до выбора. Не обрывай второй маршрут и не заставляй взрослых получать своё же согласие.',
    seed:7209,population:100,arrival:1.40,roles:['parent','child'],needs:{parent:['gift','address','review','pay'],child:['consent','gift','address','review','pay']},
    graph:field([['start',8,53],['login',25,24],['consent',38,35],['gift',44,63],['address',59,31],['review',61,75],['pay',76,51],['finish',92,54]],
      [...line('start>login>gift>address>review>pay>finish'),...line('gift>consent')]),
    patterns:['hint','fill','save','capacity'],threshold:[60,80,55,12],budget:16,
    reference:[unlink('start','login'),link('start','gift','parent'),link('start','consent','child'),link('consent','gift','child'),improve('address','fill'),improve('pay','capacity'),merge('address','review'),improve('address','capacity')],
  },
  {
    name:'Доставка за границу',brief:'Таможенные данные нужны международному заказу до оплаты. Для местных покупателей эта станция только создаёт задержку.',
    seed:8189,population:112,arrival:1.65,roles:['local','abroad'],needs:{local:['gift','address','review','pay','delivery'],abroad:['gift','address','customs','review','pay','delivery']},
    graph:field([['start',8,52],['gift',21,50],['address',34,48],['customs',48,28],['review',50,71],['pay',65,51],['delivery',78,50],['finish',92,53]],
      [...line('start>gift>address>review>pay>delivery>finish'),...line('pay>customs>delivery')]),
    patterns:['hint','fill','save','capacity'],threshold:[55,75,60,14],budget:18,
    reference:[unlink('address','review'),unlink('pay','customs'),unlink('customs','delivery'),link('address','review','local'),link('address','customs','abroad'),link('customs','review','abroad'),improve('customs','fill'),improve('pay','fill'),improve('address','capacity')],
  },
  {
    name:'Новогодняя распродажа',brief:'150 заказов приходят почти волнами. Разгрузи станции ввода, не упрощая путь за счёт обязательной оплаты. Объединение соседних этапов экономит одно прибытие.',
    seed:9241,population:150,arrival:1.04,roles:['local','pickup'],needs:{local:['gift','address','pay'],pickup:['gift','pickup','pay']},
    graph:field([['start',8,55],['gift',25,52],['address',46,33],['pickup',46,70],['captcha',65,28],['pay',77,55],['finish',93,54]],
      [...line('start>gift>address>captcha>pay>finish')]),
    patterns:['hint','fill','save','capacity'],threshold:[55,75,65,15],budget:19,
    reference:[rm('captcha'),link('address','pay','local'),link('gift','pickup','pickup'),link('pickup','pay','pickup'),improve('gift','capacity'),improve('address','fill'),improve('pay','capacity'),improve('pay','fill')],
  },
  {
    name:'Последний поезд года',brief:'Последний поезд идёт по трём сценариям: домой, за границу и в пункт выдачи. Пересобери ключевые ветки, убери лишние станции и улучши узкие места.',
    seed:10219,population:140,arrival:1.56,roles:['local','abroad','pickup'],
    needs:{local:['letter','gift','address','review','pay','delivery'],abroad:['letter','gift','address','customs','review','pay','delivery'],pickup:['letter','gift','pickup','review','pay','delivery']},
    graph:field([['start',7,54],['letter',17,39],['gift',27,61],['login',39,21],['sms',53,22],['address',45,43],['pickup',44,76],['customs',59,49],['review',65,72],['pay',76,44],['delivery',86,65],['finish',94,41]],
      [...line('start>letter>gift>login>sms>address>review>pay>delivery>finish'),...line('gift>pickup>login'),...line('address>customs>review','abroad')]),
    patterns:['hint','fill','save','capacity'],threshold:[60,80,70,18],budget:22,
    reference:[rm('login'),rm('sms'),link('gift','address','local'),link('gift','address','abroad'),link('pickup','review','pickup'),improve('address','fill'),improve('pay','fill'),improve('pay','capacity'),improve('delivery','capacity'),improve('customs','fill')],
  },
];
