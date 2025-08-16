import 'styled-components';
import { DefaultTheme as PaperTheme } from 'react-native-paper';

declare module 'styled-components/native' {
  export interface DefaultTheme extends PaperTheme {}
}