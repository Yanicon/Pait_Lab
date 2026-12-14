export interface MapMusicTrack {
  filename: string;
  title: string;
  author: string;
  source: string;
  license: string;
  licenseUrl: string;
}

const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';

export const MAP_MUSIC: readonly MapMusicTrack[] = [
  { filename: 'wintery-loop.mp3', title: 'Wintery loop', author: 'Emma_MA',
    source: 'https://opengameart.org/content/wintery-loop', license: 'CC0 1.0', licenseUrl: CC0 },
  { filename: 'through-the-snow.mp3', title: 'Through the Snow', author: 'Cleyton Kauffman',
    source: 'https://opengameart.org/content/snow-theme', license: 'CC0 1.0', licenseUrl: CC0 },
  { filename: 'winter-wind.mp3', title: 'Winter Wind', author: 'wipics',
    source: 'https://opengameart.org/content/winter-wind', license: 'CC0 1.0', licenseUrl: CC0 },
];
