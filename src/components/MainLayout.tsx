import React, { ReactNode, useState, useContext  } from 'react';
import { View, Text } from 'react-native';
import { Appbar, BottomNavigation, Drawer, Divider, Avatar, IconButton  } from 'react-native-paper';
import { AuthContext } from '../context/AuthContext';
import NewsScreen from '../screens/NewsScreen/NewsScreen';
import QuestionnaireListScreen from '../screens/QuestionnaireScreen/QuestionnaireListScreen';
import QuestionnaireByIdListScreen from '../screens/QuestionnaireScreen/QuestionnaireByIdListScreen';

import {
  Container,
  DrawerContainer,
  DrawerHeader, 
  DrawerHeaderText,
  DrawerFooter,
} from './MainLayout.styles';


interface MainLayoutProps {
  navigation: any; // Propriedade de navegação do React Navigation
}

const MainLayout: React.FC<MainLayoutProps> = ({ navigation }) => {
  const [index, setIndex] = React.useState(0);
  const [drawerVisible, setDrawerVisible] = useState(false); // Controle do estado do Drawer
  const { user, logout } = useContext(AuthContext)!;

  const routes = [
    { key: 'news', title: 'Notícias', focusedIcon: 'newspaper' },
    { key: 'questionnarie', title: 'Questionários', focusedIcon: 'clipboard-list' },
    // { key: 'faq', title: 'Dúvidas', focusedIcon: 'help-circle' },
    { key: 'respostas', title: 'Respostas', focusedIcon: 'chat' },
  ];

  const renderScene = BottomNavigation.SceneMap({
    news: () =>  <NewsScreen navigation={navigation} />,
    questionnarie: () => <QuestionnaireListScreen navigation={navigation} />,
    faq: () => <NewsScreen navigation={navigation}/>,
    respostas: () => <QuestionnaireByIdListScreen navigation={navigation} />,
  });

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Erro ao deslogar:', error);
    }
  };

  return (
    <Container>
      {/* AppBar */}
      <Appbar.Header>
        <Appbar.Action icon="menu" onPress={() => setDrawerVisible(true)} />
        <Appbar.Content title={routes[index].title} />
        <Appbar.Action icon="bell" onPress={() => {}} />
      </Appbar.Header>

      {/* Drawer */}
      {drawerVisible && (
        <DrawerContainer>
          {/* Cabeçalho com informações do usuário */}
          <DrawerHeader>
            <Avatar.Text
              size={64}
              label={user?.name ? user.name.charAt(0) : '?'}
            />
            <DrawerHeaderText>{user?.name || 'Usuário'}</DrawerHeaderText>
            <Text>{user?.email || 'email@exemplo.com'}</Text>
          </DrawerHeader>

          <Divider />

          {/* Itens do Drawer */}
          <Drawer.Section>
            <Drawer.Item
              label="Home"
              icon="home"
              onPress={() => {
                setDrawerVisible(false);
                navigation.navigate('Home');
              }}
            />
            <Drawer.Item
              label="Configurações"
              icon="cog"
              onPress={() => {
                setDrawerVisible(false);
                navigation.navigate('Settings');
              }}
            />
            <Drawer.Item
              label="Sobre"
              icon="information"
              onPress={() => {
                setDrawerVisible(false);
                navigation.navigate('About');
              }}
            />
          </Drawer.Section>

          <Divider />
          <Drawer.Section>
            <Drawer.Item
              label="Logout"
              icon="logout"
              onPress={() => {
                handleLogout();
                setDrawerVisible(false);
              }}
            />
          </Drawer.Section>

          {/* Ícone para fechar o Drawer */}
          <DrawerFooter>
            <IconButton
              icon="arrow-left"
              size={24}
              onPress={() => setDrawerVisible(false)}
            />
          </DrawerFooter>

          {/* BottomNavigation */}
       
        </DrawerContainer>
         )}
         <BottomNavigation
              navigationState={{ index, routes }}
              onIndexChange={setIndex}
              renderScene={renderScene}
            />
    </Container>
  );
};


export default MainLayout;
