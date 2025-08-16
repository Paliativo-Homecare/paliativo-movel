import React from 'react';
import { Provider as PaperProvider } from 'react-native-paper';
import { ThemeProvider } from 'styled-components/native';
import { theme } from './src/theme/theme';
import { AuthProvider } from './src/context/AuthContext';
import AppNavigator from './src/navigation/AppNavigator';

const App = () => {
  return (
    <AuthProvider>
    <PaperProvider theme={theme}>
      <ThemeProvider theme={theme}>
        <AppNavigator />
      </ThemeProvider>
    </PaperProvider>
  </AuthProvider>
  );
};

export default App;

