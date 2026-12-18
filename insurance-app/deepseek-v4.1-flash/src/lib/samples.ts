import type { Category, SampleKey } from './types';

type SampleInfo = {
  source: any;
  label: string;
  shortLabel: string;
  caption: string;
  category: Category;
};

export const SAMPLES: Record<SampleKey, SampleInfo> = {
  'car-deer': {
    source: require('../../assets/photos/car-deer.jpg'),
    label: 'Car after hitting a deer on a rainy road',
    shortLabel: 'Car on the road',
    caption: 'My car on Route 9 after hitting the deer',
    category: 'auto',
  },
  'car-close': {
    source: require('../../assets/photos/car-close.jpg'),
    label: 'Close-up of the crumpled hood and headlight',
    shortLabel: 'Dented hood',
    caption: 'Close-up of the hood and headlight',
    category: 'auto',
  },
  'home-floor': {
    source: require('../../assets/photos/home-floor.jpg'),
    label: 'Water across the kitchen floor by the sink',
    shortLabel: 'Water on the floor',
    caption: 'Water across the kitchen floor',
    category: 'home',
  },
  'home-cabinet': {
    source: require('../../assets/photos/home-cabinet.jpg'),
    label: 'Under the sink cabinet with the split pipe',
    shortLabel: 'Under the sink',
    caption: 'Under the sink after the pipe split',
    category: 'home',
  },
  'home-pipe': {
    source: require('../../assets/photos/home-pipe.jpg'),
    label: 'Close-up of the leaking pipe with a bucket',
    shortLabel: 'Leaking pipe',
    caption: 'The leaking pipe and the bucket',
    category: 'home',
  },
  'home-drying': {
    source: require('../../assets/photos/home-drying.jpg'),
    label: 'Drying fans set up in the kitchen',
    shortLabel: 'Drying fans',
    caption: 'Drying fans set up in the kitchen',
    category: 'home',
  },
  'roof': {
    source: require('../../assets/photos/roof.jpg'),
    label: 'Roof with missing shingles and a tarp',
    shortLabel: 'Roof damage',
    caption: 'Missing shingles after the windstorm',
    category: 'home',
  },
  'boat-rock': {
    source: require('../../assets/photos/boat-rock.jpg'),
    label: 'Boat pulled up beside a rock near the point',
    shortLabel: 'Boat by the rocks',
    caption: 'Second Cup beside the rock near the point',
    category: 'boat',
  },
  'boat-marina': {
    source: require('../../assets/photos/boat-marina.jpg'),
    label: 'Second Cup tied up at Harbor Point Marina',
    shortLabel: 'At the marina',
    caption: 'Second Cup at Harbor Point Marina',
    category: 'boat',
  },
};

export const SAMPLES_BY_CATEGORY: Record<Category, SampleKey[]> = {
  auto: ['car-deer', 'car-close'],
  home: ['home-floor', 'home-cabinet', 'home-pipe', 'home-drying', 'roof'],
  boat: ['boat-rock', 'boat-marina'],
};

export function sampleInfo(key?: SampleKey): SampleInfo | undefined {
  return key ? SAMPLES[key] : undefined;
}
