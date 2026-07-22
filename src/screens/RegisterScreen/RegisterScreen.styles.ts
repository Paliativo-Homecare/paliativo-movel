import styled from 'styled-components/native';
import { Text, TextInput, Button } from 'react-native-paper';
import { ScrollView, View } from 'react-native';

// Scroll principal da tela
export const ScrollContainer = styled(ScrollView)`
  flex: 1;
  padding: 16px;
  background-color: ${(p) => p.theme.colors.background};
`;

// Alinha o conteúdo do scroll
export const Container = styled(View)`
  flex: 1;
  justify-content: flex-start;
`;

// Cabeçalho da tela
export const Header = styled(Text)`
  font-size: 24px;
  font-weight: bold;
  text-align: center;
  margin-bottom: 16px;
`;

// Campo de entrada de texto
export const Input = styled(TextInput)`
  margin-bottom: 10px;
`;

// Botão de registro
export const RegisterButton = styled(Button)`
  margin-top: 40px;
`;

export const HelperTextWrapper = styled(View)`
  min-height: 20px; 
  margin-top: -12px;
  margin-left: -5px;
`;

export const HelperTextSelectWrapper = styled(View)`
  margin-top: 0px;
  margin-left: -5px;
`;