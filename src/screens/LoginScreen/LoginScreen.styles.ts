import styled from 'styled-components/native';
import { Text, View, TouchableOpacity, ScrollView } from 'react-native';
import { TextInput, Button } from 'react-native-paper';

interface TabButtonProps {
  active: boolean;
}

export const Container = styled(View)`
  flex: 1;
  background-color: ${(p) => p.theme.colors.primary};
`;

export const HeroSection = styled(View)`
  padding: 56px 24px 64px;
  align-items: center;
`;

export const HeroTitle = styled(Text)`
  font-size: 28px;
  font-weight: bold;
  color: #fff;
  margin-top: 20px;
  letter-spacing: 0.5px;
`;

export const HeroSubtitle = styled(Text)`
  font-size: 14px;
  color: rgba(255, 255, 255, 0.8);
  margin-top: 6px;
  text-align: center;
`;

export const FormCard = styled(View)`
  flex: 1;
  background-color: ${(p) => p.theme.colors.surface};
  border-top-left-radius: 28px;
  border-top-right-radius: 28px;
  padding: 32px 24px 24px;
`;

export const TabContainer = styled(View)`
  flex-direction: row;
  background-color: ${(p) => p.theme.colors.surfaceVariant};
  border-radius: 12px;
  padding: 4px;
  margin-bottom: 24px;
`;

export const TabButton = styled(TouchableOpacity)<TabButtonProps>`
  flex: 1;
  padding: 10px 0;
  align-items: center;
  border-radius: 10px;
  background-color: ${(p) => (p.active ? p.theme.colors.surface : 'transparent')};
`;

export const TabText = styled(Text)<{ active: boolean }>`
  font-size: 14px;
  font-weight: ${(p) => (p.active ? 'bold' : 'normal')};
  color: ${(p) => (p.active ? p.theme.colors.primary : p.theme.colors.onSurfaceVariant)};
`;

export const StyledInput = styled(TextInput)`
  margin-bottom: 12px;
`;

export const LoginButton = styled(Button)`
  margin-top: 8px;
  border-radius: 28px;
`;

export const Divider = styled(Text)`
  text-align: center;
  margin: 20px 0;
  color: ${(p) => p.theme.colors.onSurfaceVariant};
  font-size: 13px;
`;

export const SocialContainer = styled(View)`
  flex-direction: row;
  column-gap: 12px;
`;

export const SocialButton = styled(Button)`
  flex: 1;
  border-radius: 12px;
`;

export const Footer = styled(View)`
  align-items: center;
  margin-top: 24px;
`;

export const FooterText = styled(Text)`
  font-size: 14px;
  color: ${(p) => p.theme.colors.onBackground};
`;

export const FooterLink = styled(Text)`
  color: ${(p) => p.theme.colors.primary};
  font-weight: bold;
  font-size: 14px;
`;
