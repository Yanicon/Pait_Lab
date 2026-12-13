import type { GameId } from './contract';
export const LOCATIONS = [
  { id:'santa', slug:'santa-startup', title:'Santa Startup', site:'Штаб Деда Мороза', art:'santa-hq', stage:'Стратегия', copy:'Спаси доставку подарков: исследуй проблемы, принимай решения и балансируй пять ресурсов.', detail:'10 кампаний · карточная стратегия', x:22,y:36 },
  { id:'ux', slug:'ux-express', title:'UX Express', site:'Северный вокзал', art:'ux-station', stage:'Проектирование', copy:'Перестрой сеть станций. Посмотри, как новый маршрут меняет очереди и доставку подарков.', detail:'10 уровней · симуляция маршрутов', x:76,y:36 },
  { id:'factory', slug:'design-factory', title:'Design Factory', site:'Фабрика подарков', art:'factory', stage:'Сборка интерфейсов', copy:'Собирай макеты, запускай проверку и упаковку. Успей отправить заказы в разработку до конца смены.', detail:'10 смен · тайм-менеджмент', x:25,y:79 },
  { id:'airlines', slug:'figma-airlines', title:'Figma Airlines: Flight to Release', site:'Аэродром PAIT', art:'airfield', stage:'Релиз', copy:'Отбей макет, используй прыжки и ускорители и довези его до Production на отметке 5000 м.', detail:'10 миссий · физическая аркада', x:77,y:79 },
] as const satisfies readonly { id:GameId; slug:string; title:string; site:string; art:string; stage:string; copy:string; detail:string; x:number; y:number }[];
export type Location = typeof LOCATIONS[number];
