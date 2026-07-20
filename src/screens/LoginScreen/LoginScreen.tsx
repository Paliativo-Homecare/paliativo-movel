import React, { useContext, useState } from 'react';
import { TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { TextInput, Avatar } from 'react-native-paper';
import {
  Container,
  HeroSection,
  HeroTitle,
  HeroSubtitle,
  FormCard,
  TabContainer,
  TabButton,
  TabText,
  StyledInput,
  LoginButton,
  Divider,
  SocialContainer,
  SocialButton,
  Footer,
  FooterLink,
} from './LoginScreen.styles';
import { AuthContext } from '../../context/AuthContext';

const LoginScreen = ({ navigation }: { navigation: any }) => {
  const [isPhoneLogin, setIsPhoneLogin] = useState(false);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('joao.silva@exemplo.com');
  const [password, setPassword] = useState('senha123');
  const [showPassword, setShowPassword] = useState(false);
  const { login } = useContext(AuthContext)!;

  const handleLogin = async () => {
    try {
      await login(email, password);
    } catch (error: any) {
      Alert.alert('Erro ao fazer login', error.message || 'Tente novamente.');
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1 }}
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        bounces={false}
        keyboardShouldPersistTaps="handled"
      >
        <Container>
          <HeroSection>
            <Avatar.Icon
              icon="hospital-building"
              size={80}
              style={{ backgroundColor: 'rgba(255,255,255,0.2)' }}
              color="#fff"
            />
            <HeroTitle>Controle Paliativo</HeroTitle>
            <HeroSubtitle>Cuidado humanizado à distância</HeroSubtitle>
          </HeroSection>

          <FormCard>
            <TabContainer>
              <TabButton active={isPhoneLogin} onPress={() => setIsPhoneLogin(true)}>
                <TabText active={isPhoneLogin}>Telefone</TabText>
              </TabButton>
              <TabButton active={!isPhoneLogin} onPress={() => setIsPhoneLogin(false)}>
                <TabText active={!isPhoneLogin}>Email</TabText>
              </TabButton>
            </TabContainer>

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

            <LoginButton
              mode="contained"
              onPress={handleLogin}
              contentStyle={{ height: 52 }}
              labelStyle={{ fontSize: 16, letterSpacing: 0.5 }}
            >
              Entrar
            </LoginButton>

            <Divider>Ou acesse utilizando</Divider>

            <SocialContainer>
              <SocialButton mode="outlined" icon="google" onPress={() => {}}>
                Google
              </SocialButton>
              <SocialButton mode="outlined" icon="facebook" onPress={() => {}}>
                Facebook
              </SocialButton>
            </SocialContainer>

            <Footer>
              <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                <FooterLink>Não tem uma conta? Cadastre-se</FooterLink>
              </TouchableOpacity>
            </Footer>
          </FormCard>
        </Container>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default LoginScreen;
