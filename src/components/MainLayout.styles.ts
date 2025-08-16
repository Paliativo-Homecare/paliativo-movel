import { Drawer } from 'react-native-paper';
import { View, TouchableOpacity, Text } from 'react-native';
import styled from 'styled-components';
// Container principal da tela
export const Container = styled(View)`
  flex: 1;
`;

// Container do Drawer lateral
export const DrawerContainer = styled(View)`
  position: absolute;
  width: 300px;
  height: 100%;
  background-color: #fff;
  elevation: 5;
  padding-top: 40px;
  z-index: 2;
`;

// Item estilizado do Drawer
export const DrawerItemStyled = styled(Drawer.Item)`
  margin: 16px 0;
`;

// Overlay para clicar fora e fechar o Drawer
export const DrawerOverlay = styled(TouchableOpacity)`
  position: absolute;
  width: 100%;
  height: 100%;
  background-color: rgba(0, 0, 0, 0.5);
  z-index: 1;
`;

// Cabeçalho do Drawer com avatar e informações
export const DrawerHeader = styled(View)`
  padding: 16px;
  align-items: center;
  background-color: #f5f5f5;
`;

// Nome do usuário no cabeçalho
export const DrawerHeaderText = styled(Text)`
  margin-top: 8px;
  font-size: 18px;
  font-weight: bold;
  color: #333;
`;

// Rodapé do Drawer para o botão de fechar
export const DrawerFooter = styled(View)`
  margin-top: auto;
  align-items: flex-end;
  padding: 16px;
`;


