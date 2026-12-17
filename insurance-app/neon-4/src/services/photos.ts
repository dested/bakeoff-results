import type { ImageSourcePropType } from 'react-native';

// Static bundled local image registry — 100% offline, zero remote URLs.
export const BUNDLED_ASSETS: Record<string, ImageSourcePropType> = {
  'deer-damage': require('../../assets/images/photos/deer-damage.jpg'),
  'boathouse-damage': require('../../assets/images/photos/boathouse-damage.jpg'),
  'roofer-estimate': require('../../assets/images/photos/roofer-estimate.jpg'),
  'boat-prop-damage': require('../../assets/images/photos/boat-prop-damage.jpg'),
  'ceiling-leak': require('../../assets/images/photos/ceiling-leak.jpg'),
  'adjuster-dan': require('../../assets/images/photos/adjuster-dan.png'),
  'adjuster-sara': require('../../assets/images/photos/adjuster-sara.png'),
};

export interface CameraStandInScene {
  assetKey: string;
  label: string;
  subtitle: string;
  caption: string;
  category: 'auto' | 'home' | 'boat' | 'estimate';
}

export const CAMERA_STANDIN_SCENES: CameraStandInScene[] = [
  {
    assetKey: 'deer-damage',
    label: 'Front right headlight & bumper',
    subtitle: 'Subaru Outback · County Rd 12 (rainy dusk)',
    caption: 'Subaru right headlight & bumper damage (County Rd 12)',
    category: 'auto',
  },
  {
    assetKey: 'roofer-estimate',
    label: 'Northwoods Roofing written estimate',
    subtitle: 'Quote #NW-2614 · $3,640.00 on kitchen table',
    caption: 'Northwoods Roofing written estimate ($3,640.00)',
    category: 'estimate',
  },
  {
    assetKey: 'ceiling-leak',
    label: 'Kitchen ceiling water leak',
    subtitle: 'Water ring & paint bubble above oak cabinets',
    caption: 'Kitchen ceiling water damage & active drip',
    category: 'home',
  },
  {
    assetKey: 'boathouse-damage',
    label: 'Boathouse roof & cedar gutter',
    subtitle: 'Fallen red pine limb across south corner',
    caption: 'Boathouse roof shakes & bent cedar gutter',
    category: 'home',
  },
  {
    assetKey: 'boat-prop-damage',
    label: 'Lund 1650 propeller & skeg',
    subtitle: '60 HP Mercury lower unit at Cedar Bay dock',
    caption: 'Outboard bent propeller blade & skeg scuff',
    category: 'boat',
  },
];

export function resolvePhotoSource(photo: { uri?: string | null; assetKey?: string | null }): ImageSourcePropType | null {
  if (photo.assetKey && BUNDLED_ASSETS[photo.assetKey]) {
    return BUNDLED_ASSETS[photo.assetKey];
  }
  if (photo.uri) {
    return { uri: photo.uri };
  }
  return null;
}
