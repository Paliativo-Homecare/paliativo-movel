import styled from 'styled-components';
import { Text, View, TouchableOpacity } from 'react-native';
import { TextInput, Button } from 'react-native-paper';


interface TabButtonProps {
  active: boolean;
}

// Container principal
export const Container = styled(View)`
  flex: 1;
  padding: 16px;
  justify-content: center;
  background-color: #fff;
`;

// Título
export const Title = styled(Text)`
  font-size: 24px;
  font-weight: bold;
  text-align: center;
  margin-bottom: 32px;
`;

// Tabs
export const TabContainer = styled(View)`
  flex-direction: row;
  justify-content: center;
  margin-bottom: 16px;
`;

export const TabButton = styled(TouchableOpacity)<TabButtonProps>`
  padding: 8px 24px;
  border-bottom-width: 2px;
  border-bottom-color: ${(props) => (props.active ? '#000' : 'transparent')};
`;

export const TabText = styled(Text)<{ active: boolean }>`
  font-weight: ${(props) => (props.active ? 'bold' : 'normal')};
  color: ${(props) => (props.active ? '#000' : '#aaa')};
`;

// Inputs
export const StyledInput = styled(TextInput)`
  margin-bottom: 16px;
`;

// Botão de login
export const LoginButton = styled(Button)`
  margin-top: 16px;
  padding: 8px;
`;

// Divisor
export const Divider = styled(Text)`
  text-align: center;
  margin: 16px 0;
`;

// Botões sociais
export const SocialContainer = styled(View)`
  flex-direction: row;
  justify-content: space-evenly;
`;

export const SocialButton = styled(Button)`
  flex: 1;
  margin: 0 8px;
`;

// Footer
export const Footer = styled(View)`
  flex-direction: row;
  justify-content: center;
  margin-top: 16px;
`;

export const FooterText = styled(Text)`
  font-size: 14px;
`;

export const FooterLink = styled(Text)`
  color: ${(props) => props.theme.colors.primary};
  font-weight: bold;
`;
