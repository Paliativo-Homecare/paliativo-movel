import React, { useContext } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { NavigationContainer } from '@react-navigation/native';
import { AuthContext } from '../context/AuthContext';
import LoginScreen from '../screens/LoginScreen/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen/RegisterScreen';
import NewsScreen from '../screens/NewsScreen/NewsScreen';
import NewsDetailScreen from '../screens/NewsScreen/NewsDetailScreen'
import MainLayout from '../components/MainLayout';
import QuestionnaireByIdListScreen from "../screens/QuestionnaireScreen/QuestionnaireByIdListScreen";
import QuestionnaireResponsesScreen from '../screens/QuestionnaireScreen/QuestionnaireResponsesScreen';
import QuestionnaireDetailScreen from "../screens/QuestionnaireScreen/QuestionnaireDetailScreen";
import { ActivityIndicator, View } from 'react-native';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const { user, isLoading } = useContext(AuthContext)!;

  if (isLoading) {
    // Mostra um indicador de carregamento enquanto verifica o estado do usuário
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          // Passamos navigation para MainLayout usando uma função
         <>
         <Stack.Screen name="Main">
            {(props) => <MainLayout {...props} />}
          </Stack.Screen>
          <Stack.Screen name="QuestionnaireDetail" component={QuestionnaireDetailScreen} />
          <Stack.Screen name="QuestionnaireResponses" component={QuestionnaireResponsesScreen} />
          <Stack.Screen name="News" component={NewsScreen} />
          <Stack.Screen name="NewsDetail" component={NewsDetailScreen} />
          
          </>
        ) : (
          // Usuário não autenticado -> redireciona para a tela de login
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} /> 
          </>   
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};

export default AppNavigator;
