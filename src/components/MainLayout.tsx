import React, { useState, useContext, useRef, useCallback, useEffect } from 'react';
import { View, Text } from 'react-native';
import {
  Appbar,
  BottomNavigation,
  Drawer,
  Divider,
  Avatar,
  IconButton,
  useTheme,
} from 'react-native-paper';
import { useFocusEffect } from '@react-navigation/native';
import { AuthContext } from '../context/AuthContext';
import NewsScreen from '../screens/NewsScreen/NewsScreen';
import QuestionnaireListScreen from '../screens/QuestionnaireScreen/QuestionnaireListScreen';
import QuestionnaireByIdListScreen from '../screens/QuestionnaireScreen/QuestionnaireByIdListScreen';
import TesteDesempenho from '../screens/QuestionnaireScreen/TesteDesempenhoScreen';
import ProfileScreen from '../screens/ProfileScreen/ProfileScreen';
import MandatoryQuestionnaireModal from './MandatoryQuestionnaireModal';
import { useMandatoryQuestionnaires } from '../hooks/useMandatoryQuestionnaires';

import {
  Container,
  DrawerContainer,
  DrawerHeader,
  DrawerHeaderText,
  DrawerFooter,
} from './MainLayout.styles';

interface MainLayoutProps {
  navigation: any;
}

const MainLayout: React.FC<MainLayoutProps> = ({ navigation }) => {
  const [index, setIndex] = React.useState(0);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [mandatoryModalVisible, setMandatoryModalVisible] = useState(false);
  const { user, logout } = useContext(AuthContext)!;
  const theme = useTheme();

  const {
    items: mandatoryItems,
    pending: mandatoryPending,
    pendingCount: mandatoryPendingCount,
    loading: mandatoryLoading,
    refresh: refreshMandatory,
  } = useMandatoryQuestionnaires(user?.uid);

  // dispara o modal uma vez por montagem (login/cold start), não a cada troca de aba
  const shownThisMountRef = useRef(false);
  useEffect(() => {
    if (!mandatoryLoading && !shownThisMountRef.current) {
      shownThisMountRef.current = true;
      if (mandatoryPendingCount > 0) setMandatoryModalVisible(true);
    }
  }, [mandatoryLoading, mandatoryPendingCount]);

  // mantém badge/lista atualizados ao voltar o foco pra tela Main, sem reabrir o modal
  useFocusEffect(
    useCallback(() => {
      if (user?.uid) refreshMandatory();
    }, [user?.uid, refreshMandatory])
  );

  const routes = [
    { key: 'news',          title: 'Notícias',     focusedIcon: 'newspaper',      unfocusedIcon: 'newspaper-variant-outline' },
    { key: 'questionnarie', title: 'Questionários', focusedIcon: 'clipboard-list', unfocusedIcon: 'clipboard-list-outline' },
    // { key: 'faq',           title: 'Desempenho',   focusedIcon: 'chart-bar',      unfocusedIcon: 'chart-bar' },
    { key: 'respostas',     title: 'Respostas',    focusedIcon: 'folder-open',    unfocusedIcon: 'folder-outline' },
    { key: 'perfil',        title: 'Perfil',       focusedIcon: 'account-circle', unfocusedIcon: 'account-circle-outline',
      badge: mandatoryPendingCount > 0 ? mandatoryPendingCount : undefined },
  ];

  const renderScene = BottomNavigation.SceneMap({
    news:          () => <NewsScreen navigation={navigation} />,
    questionnarie: () => <QuestionnaireListScreen navigation={navigation} />,
    faq:           () => <TesteDesempenho navigation={navigation} />,
    respostas:     () => <QuestionnaireByIdListScreen navigation={navigation} />,
    perfil:        () => (
      <ProfileScreen
        navigation={navigation}
        user={user}
        items={mandatoryItems}
        loading={mandatoryLoading}
        onRefresh={refreshMandatory}
      />
    ),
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
      <Appbar.Header
        style={{ backgroundColor: theme.colors.primary, elevation: 0 }}
      >
        <Appbar.Action
          icon="menu"
          iconColor="#fff"
          onPress={() => setDrawerVisible(true)}
        />
        <Appbar.Content
          title={routes[index].title}
          titleStyle={{ color: '#fff', fontWeight: '700', fontSize: 20 }}
        />
      </Appbar.Header>

      {drawerVisible && (
        <>
          <View
            onTouchEnd={() => setDrawerVisible(false)}
            style={{
              position: 'absolute',
              width: '100%',
              height: '100%',
              backgroundColor: theme.colors.backdrop,
              zIndex: 1,
            }}
          />
          <DrawerContainer>
            <DrawerHeader>
              <Avatar.Text
                size={64}
                label={user?.name ? user.name.charAt(0).toUpperCase() : '?'}
                style={{ backgroundColor: theme.colors.primary }}
                color="#fff"
              />
              <DrawerHeaderText>{user?.name || 'Usuário'}</DrawerHeaderText>
              <Text style={{ color: theme.colors.onSurfaceVariant, fontSize: 13, marginTop: 2 }}>
                {user?.email || 'email@exemplo.com'}
              </Text>
            </DrawerHeader>

            <Divider style={{ marginVertical: 8 }} />

            <Drawer.Section>
              <Drawer.Item
                label="Home"
                icon="home-outline"
                onPress={() => { setDrawerVisible(false); navigation.navigate('Home'); }}
              />
              <Drawer.Item
                label="Configurações"
                icon="cog-outline"
                onPress={() => { setDrawerVisible(false); navigation.navigate('Settings'); }}
              />
              <Drawer.Item
                label="Sobre"
                icon="information-outline"
                onPress={() => { setDrawerVisible(false); navigation.navigate('About'); }}
              />
            </Drawer.Section>

            <Divider style={{ marginVertical: 8 }} />

            <Drawer.Section>
              <Drawer.Item
                label="Logout"
                icon="logout"
                onPress={() => { handleLogout(); setDrawerVisible(false); }}
              />
            </Drawer.Section>

            <DrawerFooter>
              <IconButton
                icon="arrow-left"
                size={22}
                iconColor={theme.colors.onSurfaceVariant}
                onPress={() => setDrawerVisible(false)}
              />
            </DrawerFooter>
          </DrawerContainer>
        </>
      )}

      <BottomNavigation
        navigationState={{ index, routes }}
        onIndexChange={setIndex}
        renderScene={renderScene}
        barStyle={{ backgroundColor: theme.colors.surface }}
        activeColor={theme.colors.primary}
        inactiveColor={theme.colors.onSurfaceVariant}
      />

      <MandatoryQuestionnaireModal
        visible={mandatoryModalVisible}
        pending={mandatoryPending}
        onDismiss={() => setMandatoryModalVisible(false)}
        onFillNow={(formId) => {
          setMandatoryModalVisible(false);
          navigation.navigate('QuestionnaireDetail', { id: formId, mandatory: true });
        }}
      />
    </Container>
  );
};

export default MainLayout;
