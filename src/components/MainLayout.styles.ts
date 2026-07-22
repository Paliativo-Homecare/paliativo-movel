import { Drawer } from 'react-native-paper';
import { View, TouchableOpacity, Text } from 'react-native';
import styled from 'styled-components/native';

export const Container = styled(View)`
  flex: 1;
  background-color: ${(p) => p.theme.colors.background};
`;

export const DrawerContainer = styled(View)`
  position: absolute;
  width: 300px;
  height: 100%;
  background-color: ${(p) => p.theme.colors.surface};
  elevation: 8;
  padding-top: 40px;
  z-index: 2;
  border-top-right-radius: 24px;
  border-bottom-right-radius: 24px;
`;

export const DrawerItemStyled = styled(Drawer.Item)`
  margin: 8px 0;
  border-radius: 12px;
`;

export const DrawerOverlay = styled(TouchableOpacity)`
  position: absolute;
  width: 100%;
  height: 100%;
  background-color: ${(p) => p.theme.colors.backdrop};
  z-index: 1;
`;

export const DrawerHeader = styled(View)`
  padding: 24px 16px 16px;
  align-items: center;
  background-color: ${(p) => p.theme.colors.secondaryContainer};
  border-bottom-width: 1px;
  border-bottom-color: ${(p) => p.theme.colors.outlineVariant};
`;

export const DrawerHeaderText = styled(Text)`
  margin-top: 10px;
  font-size: 18px;
  font-weight: bold;
  color: ${(p) => p.theme.colors.onSurface};
`;

export const DrawerFooter = styled(View)`
  margin-top: auto;
  align-items: flex-end;
  padding: 16px;
`;
