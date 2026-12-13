export type WorldId = 'santa-startup' | 'ux-express' | 'design-factory' | 'release-rush';
export type Scenery = 'village' | 'rail' | 'factory' | 'release';
export type TrackObject = { x: number; y: number; kind: 'coin' | 'boost' | 'enemy' | 'gate'; label?: string };
export type FlightTrack = {
  id: string;
  name: string;
  distance: number;
  goal: string;
  scenery: Scenery;
  drag: number;
  wind: number;
  objects: TrackObject[];
  gateCount?: number;
};
export type ReleaseWorld = {
  id: WorldId;
  name: string;
  subtitle: string;
  description: string;
  icon: 'gift' | 'flake' | 'fir' | 'release';
  tracks: FlightTrack[];
};
export type UpgradeLevels = { power: number; speed: number; slide: number };
export type FlightResult = { coins: number; distance: number; released: boolean; gates: number };
