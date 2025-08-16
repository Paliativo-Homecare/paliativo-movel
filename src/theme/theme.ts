import { DefaultTheme as PaperTheme } from 'react-native-paper';

export const theme = {
  ...PaperTheme,
  colors: {
    ...PaperTheme.colors,
    primary: '#6200ee',
    accent: '#03dac4',
    background: '#f6f6f6',
    surface: '#ffffff',
    text: '#000000',
  },
};

export type ThemeType = typeof theme;

export default theme;
