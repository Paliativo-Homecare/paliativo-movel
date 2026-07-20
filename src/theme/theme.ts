import { MD3LightTheme } from 'react-native-paper';

const palette = {
  blue50:  '#EBF5F5',
  blue100: '#CBE8E2',
  blue200: '#9FD3CA',
  blue500: '#4A90B8',
  blue700: '#2D6B60',
  blue900: '#1E2D3D',
  grey50:  '#F0F9F7',
  grey200: '#D4EDE8',
  grey400: '#9CB4B0',
  white:   '#FFFFFF',
};

export const theme = {
  ...MD3LightTheme,
  roundness: 4,
  colors: {
    ...MD3LightTheme.colors,

    primary:              palette.blue500,
    onPrimary:            palette.white,
    primaryContainer:     palette.blue100,
    onPrimaryContainer:   palette.blue900,

    secondary:            palette.blue700,
    onSecondary:          palette.white,
    secondaryContainer:   palette.blue50,
    onSecondaryContainer: palette.blue900,

    tertiary:             '#5E8A6E',
    onTertiary:           palette.white,
    tertiaryContainer:    '#B8DCCA',
    onTertiaryContainer:  palette.blue900,

    background:           palette.grey50,
    onBackground:         palette.blue900,

    surface:              palette.white,
    onSurface:            palette.blue900,
    surfaceVariant:       palette.grey200,
    onSurfaceVariant:     palette.blue700,

    outline:              palette.grey400,
    outlineVariant:       palette.grey200,

    inverseSurface:       palette.blue900,
    inverseOnSurface:     palette.white,
    inversePrimary:       palette.blue100,

    elevation: {
      level0: 'transparent',
      level1: '#F2F9F7',
      level2: '#EBF5F2',
      level3: '#E4F1ED',
      level4: '#E0EFE9',
      level5: '#D9EBE5',
    },

    surfaceDisabled:   'rgba(30, 45, 61, 0.12)',
    onSurfaceDisabled: 'rgba(30, 45, 61, 0.38)',
    backdrop:          'rgba(30, 45, 61, 0.4)',
  },
};

export type ThemeType = typeof theme;
export default theme;
