export interface ResourceLink {
  name: string;
  url: string;
  note: string;
}

export const FIGMA_RESOURCES: { title: string; links: ResourceLink[] }[] = [
  {
    title: 'Прототипирование в Figma Design',
    links: [
      {
        name: 'Первые шаги в прототипировании',
        url: 'https://help.figma.com/hc/en-us/articles/360040314193-Guide-to-prototyping-in-Figma',
        note: 'Фреймы, триггеры, действия и проверка пользовательского пути в Present.',
      },
      {
        name: 'Анимации в прототипе',
        url: 'https://help.figma.com/hc/en-us/articles/360040522373-Prototype-animations',
        note: 'Как выбрать переход для экрана, галереи или открывающейся панели.',
      },
      {
        name: 'Smart Animate: общие слои',
        url: 'https://help.figma.com/hc/en-us/articles/360039818874-Smart-animate-layers-between-frames',
        note: 'Имена и свойства слоёв, которые связывают два состояния.',
      },
      {
        name: 'Кривые и пружины',
        url: 'https://help.figma.com/hc/en-us/articles/360051748654-Prototype-easing-and-spring-animations',
        note: 'Как настроить ускорение, замедление и отскок.',
      },
      {
        name: 'Интерактивные компоненты',
        url: 'https://help.figma.com/hc/en-us/articles/360061175334-Create-interactive-components-with-variants',
        note: 'Как собрать варианты и переключать состояния через Change to.',
      },
      {
        name: 'Оверлеи',
        url: 'https://help.figma.com/hc/en-us/articles/360039818254-Create-overlays-in-your-prototypes',
        note: 'Как открыть модальное окно поверх экрана и вернуться к исходному состоянию.',
      },
    ],
  },
  {
    title: 'Figma Motion: уроки анимации',
    links: [
      {
        name: 'Основы моушн-дизайна',
        url: 'https://help.figma.com/hc/en-us/sections/41236726027287',
        note: 'Практический курс Figma о тайминге, последовательности, кривых и трансформациях.',
      },
      {
        name: 'Таймлайн Figma Motion',
        url: 'https://help.figma.com/hc/en-us/articles/41405906446999-Use-the-Figma-Motion-timeline',
        note: 'Как задавать ключевые кадры и проверять движение на таймлайне. Для домашек PAIT Lab достаточно вкладки Prototype.',
      },
    ],
  },
  {
    title: 'Figma Agents',
    links: [
      {
        name: 'Агент в файле Figma Design',
        url: 'https://help.figma.com/hc/en-us/articles/37998629035799-Work-with-the-Figma-agent-in-design-files',
        note: 'Где открыть агента и как попросить его собрать или проверить состояния и взаимодействия.',
      },
      {
        name: 'Как агент редактирует холст',
        url: 'https://help.figma.com/hc/en-us/articles/42495251338775-Write-to-canvas',
        note: 'Работа с настоящими слоями и компонентами через Figma MCP. Результат всё равно проверьте в Present.',
      },
    ],
  },
];
