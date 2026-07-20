import 'styled-components';
import { MD3Theme } from 'react-native-paper';

declare module 'styled-components' {
  export interface DefaultTheme extends MD3Theme {}
}
