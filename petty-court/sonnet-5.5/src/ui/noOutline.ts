import { Platform } from 'react-native';

/** Web-only: hide the browser focus ring on our custom inputs (React Native rejects `outlineStyle: none`). */
export const noOutline: any = Platform.OS === 'web' ? { outlineStyle: 'none' } : {};
