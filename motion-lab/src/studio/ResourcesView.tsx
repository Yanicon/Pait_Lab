import { useLayoutEffect, useRef } from 'react';
import { Card } from '@astryxdesign/core/Card';
import { Icon } from '@astryxdesign/core/Icon';
import { VStack } from '@astryxdesign/core/VStack';
import { Heading, Text } from '@astryxdesign/core/Text';
import { FIGMA_RESOURCES, type ResourceLink } from '../data/figmaResources';

/* Витрины веб-анимации: куда смотреть, чтобы набирать глаз на движение */
const SHOWCASE_LINKS = [
  {
    name: 'Awwwards',
    url: 'https://www.awwwards.com',
    note: 'Сайты с наградами и разборы интерактивных проектов.',
  },
  {
    name: 'Godly',
    url: 'https://godly.website',
    note: 'Коллекция сайтов с необычной навигацией и анимацией.',
  },
  {
    name: 'Minimal Gallery',
    url: 'https://minimal.gallery',
    note: 'Минималистичные интерфейсы с деликатной анимацией.',
  },
  {
    name: 'Land-book',
    url: 'https://land-book.com',
    note: 'Лендинги, на которых можно изучать переходы между секциями.',
  },
  {
    name: 'The FWA',
    url: 'https://thefwa.com',
    note: 'Эксперименты с графикой и интерактивными форматами.',
  },
  {
    name: 'Codrops',
    url: 'https://tympanus.net/codrops',
    note: 'Интерактивные эффекты с примерами и исходным кодом.',
  },
];

const COLUMNS = [
  FIGMA_RESOURCES.slice(0, 2),
  [...FIGMA_RESOURCES.slice(2), { title: 'Где искать вдохновение', links: SHOWCASE_LINKS }],
];

function ResourceGroup({ title, links, id }: { title: string; links: ResourceLink[]; id: string }) {
  return (
    <section className="resource-group" aria-labelledby={id}>
      <Card className="resource-card" padding={0}>
        <Heading id={id} level={2} className="resource-group-title">{title}</Heading>
        <ul className="resource-links">
          {links.map(({ name, url, note }) => (
            <li key={url}>
              <a className="resource-link" href={url} target="_blank" rel="noopener noreferrer">
                <Text as="span" className="resource-link-name" weight="semibold">{name}</Text>
                <Icon className="resource-link-icon" icon="externalLink" size="sm" color="secondary" aria-hidden="true" />
                <Text as="span" className="resource-link-note" color="secondary">{note}</Text>
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

export function ResourcesView() {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => { titleRef.current?.focus({ preventScroll: true }); }, []);

  return (
    <section className="resources-view" aria-labelledby="resources-title">
      <header className="resources-intro">
        <Heading ref={titleRef} id="resources-title" level={1} type="display-2" weight="semibold" tabIndex={-1}>
          Полезные ссылки
        </Heading>
        <Text as="p" color="secondary">
          Документация Figma для домашней практики и галереи с примерами анимации в интерфейсах.
          Ссылки открываются в новой вкладке.
        </Text>
      </header>
      <section className="resource-groups" aria-label="Материалы">
        {COLUMNS.map((groups, column) => (
          <VStack key={groups[0].title} gap={4}>
            {groups.map(({ title, links }, index) => (
              <ResourceGroup key={title} title={title} links={links} id={`resources-group-${column}-${index}`} />
            ))}
          </VStack>
        ))}
      </section>
    </section>
  );
}
