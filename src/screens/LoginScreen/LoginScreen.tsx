import React, { useContext, useState } from 'react';
import { TouchableOpacity, Alert, Text  } from 'react-native';
import { TextInput, Button, useTheme } from 'react-native-paper';
import {
  Container,
  Title,
  TabContainer,
  TabButton,
  TabText,
  StyledInput,
  LoginButton,
  Divider,
  SocialContainer,
  SocialButton,
  Footer,
  FooterText,
  FooterLink,
} from './LoginScreen.styles';
import { AuthContext } from '../../context/AuthContext';

const LoginScreen = ({ navigation }: { navigation: any }) => {
  const theme = useTheme(); // Acessa o tema global
  const [isPhoneLogin, setIsPhoneLogin] = useState(false); // Alternar entre número de telefone e email
  const [phone, setPhone] = useState('');
  // const [email, setEmail] = useState('testehomecare@gmail.com');
  // const [password, setPassword] = useState('123456a');
  const [email, setEmail] = useState('joao.silva@exemplo.com');
  const [password, setPassword] = useState('senha123');
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useContext(AuthContext)!;

  const handleLogin = async () => {
    try {
      await login(email, password); // Realiza o login com Firebase
      Alert.alert('Login bem-sucedido!', 'Você está autenticado.');
    } catch (error: any) {
      Alert.alert('Erro ao fazer login', error.message || 'Tente novamente.');
    }
  };

  return (
    <Container>
      {/* Título */}
      <Title>Controle Paliativo</Title>

      {/* Alternar entre número de telefone e email */}
      <TabContainer>
        <TabButton active={isPhoneLogin} onPress={() => setIsPhoneLogin(true)}>
          <TabText active={isPhoneLogin}>Número de telefone</TabText>
        </TabButton>
        <TabButton active={!isPhoneLogin} onPress={() => setIsPhoneLogin(false)}>
          <TabText active={!isPhoneLogin}>Email</TabText>
        </TabButton>
      </TabContainer>

      {/* Campos de entrada */}
      {isPhoneLogin ? (
        <StyledInput
          mode="outlined"
          label="Número de telefone"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
      ) : (
        <StyledInput
          mode="outlined"
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
        />
      )}

      <StyledInput
        mode="outlined"
        label="Senha"
        value={password}
        onChangeText={setPassword}
        secureTextEntry={!showPassword}
        right={
          <TextInput.Icon
            icon={showPassword ? 'eye-off' : 'eye'}
            onPress={() => setShowPassword(!showPassword)}
          />
        }
      />

      {/* Botão de login */}
      <LoginButton mode="contained" onPress={handleLogin}>
        Entrar
      </LoginButton>

      {/* Divisor */}
      <Divider>Ou acesse utilizando</Divider>

      {/* Botões sociais */}
      <SocialContainer>
        <SocialButton
          mode="outlined"
          icon="google"
          onPress={() => {}}
        >
          Google
        </SocialButton>
        <SocialButton
          mode="outlined"
          icon="facebook"
          onPress={() => {}}
        >
          Facebook
        </SocialButton>
      </SocialContainer>

      {/* Registro */}
      <Footer>
        <TouchableOpacity onPress={() => navigation.navigate('Register')}>
          <FooterText style={{ marginTop: 16, textAlign: 'center', color: '#6200ee' }}>
            Não tem uma conta? Cadastre-se
          </FooterText>
      </TouchableOpacity>
      </Footer>
    </Container>
  );
};

export default LoginScreen;
