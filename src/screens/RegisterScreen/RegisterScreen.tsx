import React, { useState } from 'react';
import { Alert } from 'react-native';
import { HelperText, Appbar, useTheme } from 'react-native-paper';
import { useForm, Controller } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';
import { auth, firestore } from '../../../firebaseConfig';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { createUserWithEmailAndPassword } from 'firebase/auth';
import { Dropdown } from 'react-native-paper-dropdown';
import {
  Container,
  ScrollContainer,
  Input,
  RegisterButton,
  HelperTextWrapper,
  HelperTextSelectWrapper
} from './RegisterScreen.styles';

// Validação com Yup
const schema = yup.object().shape({
  name: yup.string().required('O nome é obrigatório'),
  email: yup.string().email('Email inválido').required('O email é obrigatório'),
  motherName: yup.string().required('O nome da mãe é obrigatório'),
  password: yup.string().min(6, 'A senha deve ter no mínimo 6 caracteres').required('A senha é obrigatória'),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref('password')], 'As senhas devem coincidir')
    .required('A confirmação da senha é obrigatória'),
  birthDate: yup.string().required('A data de nascimento é obrigatória'),
  cpf: yup
    .string()
    .matches(/^\d{11}$/, 'O CPF deve ter 11 dígitos')
    .required('O CPF é obrigatório'),
  treatmentYears: yup.string().required('Selecione os anos em tratamento'),
});

const RegisterScreen = ({ navigation }: { navigation: any }) => {
  const theme = useTheme();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [cpfError, setCpfError] = useState(false); // Controle de erro do CPF
  const [cpfErrorMessage, setCpfErrorMessage] = useState(''); // Mensagem de erro para o CPF


  const yearsOptions = [
    { label: 'Menos de um ano', value: 'Menos de um ano' },
    { label: '1 ano', value: '1 ano' },
    { label: '2 anos', value: '2 anos' },
    { label: '3 anos', value: '3 anos' },
    { label: '4 anos', value: '4 anos' },
    { label: '5 anos', value: '5 anos' },
    { label: '6 anos', value: '6 anos' },
    { label: '7 anos', value: '7 anos' },
    { label: '8 anos', value: '8 anos' },
    { label: '9 anos', value: '9 anos' },
    { label: '10 anos', value: '10 anos' },
    { label: 'Mais de 10 anos', value: 'Mais de 10 anos' },
  ];

  // Valores iniciais para os campos do formulário
  const defaultValues = {
    name: 'João da Silva',
    email: 'joao.silva@exemplo.com',
    motherName: 'Maria da Silva',
    password: 'senha123',
    confirmPassword: 'senha123',
    birthDate: '01/01/1985',
    cpf: '12345678901',
    treatmentYears: '2 anos',
  };
  const {
    control,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm({
    resolver: yupResolver(schema),
    defaultValues, // Dados fictícios definidos aqui
  });

  const handleRegister = async (data: any) => {
    try {
       setCpfError(false);
      setCpfErrorMessage('');

      // Verifica se o CPF já está registrado
      const userDoc = doc(firestore, 'users', data.cpf);
      const docSnapshot = await getDoc(userDoc);

      if (docSnapshot.exists()) {
        setCpfError(true);
        setCpfErrorMessage('Usuário já cadastrado');
        setError('cpf', { type: 'manual', message: 'Usuário já cadastrado' });
        return; // Interrompe o registro
      }
      
      const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);

      const userUid = userCredential.user.uid;
      const userDocRef = doc(firestore, 'users', userUid); // O UID do usuário será a chave
      await setDoc(userDocRef, {
        name: data.name,
        email: data.email,
        motherName: data.motherName,
        birthDate: data.birthDate,
        treatmentYears: data.treatmentYears,
        cpf: data.cpf,
      });
      // Alert.alert('Sucesso', 'Usuário cadastrado com sucesso!');
    } catch (error: any) {
      Alert.alert('Erro', 'Não foi possível cadastrar o usuário.');
    }
  };

  return (
    <>
      {/* Appbar.Header com o botão de voltar */}
      <Appbar.Header style={{ backgroundColor: theme.colors.primary, elevation: 0 }}>
        <Appbar.BackAction iconColor="#fff" onPress={() => navigation.navigate('Login')} />
        <Appbar.Content
          title="Cadastro"
          titleStyle={{ color: '#fff', fontWeight: '700' }}
        />
      </Appbar.Header>

      <ScrollContainer>
        <Container>
          <Controller
            control={control}
            name="name"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="Nome"
                  value={value}
                  onChangeText={onChange}
                  error={!!errors.name}
                  mode="outlined"
                />
               <HelperTextWrapper>
                  {errors.name ? (
                    <HelperText type="error">{errors.name.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="email"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="Email"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="email-address"
                  error={!!errors.email}
                  mode="outlined"
                />
                <HelperTextWrapper>
                  {errors.email ? (
                    <HelperText type="error">{errors.email.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="cpf"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="CPF"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="numeric"
                  error={!!errors.cpf}
                  mode="outlined"
                />
               <HelperTextWrapper>
                  {errors.cpf ? (
                    <HelperText type="error">{cpfErrorMessage || errors.cpf?.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="motherName"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="Nome da Mãe"
                  value={value}
                  onChangeText={onChange}
                  error={!!errors.motherName}
                  mode="outlined"
                />
                <HelperTextWrapper>
                  {errors.motherName ? (
                    <HelperText type="error">{errors.motherName.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="password"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="Senha"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry={!showPassword}
                  error={!!errors.password}
                  mode="outlined"
                  right={
                    <Input.Icon
                      icon={showPassword ? 'eye-off' : 'eye'}
                      onPress={() => setShowPassword(!showPassword)}
                    />
                  }
                />
                <HelperTextWrapper>
                  {errors.password ? (
                    <HelperText type="error">{errors.password.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="confirmPassword"
            render={({ field: { onChange, value } }) => (
              <>
                <Input
                  label="Confirmar Senha"
                  value={value}
                  onChangeText={onChange}
                  secureTextEntry={!showConfirmPassword}
                  error={!!errors.confirmPassword}
                  mode="outlined"
                  right={
                    <Input.Icon
                      icon={showConfirmPassword ? 'eye-off' : 'eye'}
                      onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    />
                  }
                />
                <HelperTextWrapper>
                  {errors.confirmPassword ? (
                    <HelperText type="error">{errors.confirmPassword.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextWrapper>
              </>
            )}
          />

          <Controller
            control={control}
            name="treatmentYears"
            render={({ field: { onChange, value } }) => (
              <>
                <Dropdown
                  label="Anos em Tratamento"
                  mode="outlined"
                  value={value}
                  onSelect={onChange}
                  options={yearsOptions}
                />
                <HelperTextSelectWrapper>
                  {errors.treatmentYears ? (
                    <HelperText type="error">{errors.treatmentYears.message}</HelperText>
                  ) : (
                    <HelperText type="info" style={{ opacity: 0 }}>
                      Placeholder invisível
                    </HelperText>
                  )}
                </HelperTextSelectWrapper>
              </>
            )}
          />

          <RegisterButton mode="contained" onPress={handleSubmit(handleRegister)}>
            Cadastrar
          </RegisterButton>
        </Container>
      </ScrollContainer>
    </>
  );
};

export default RegisterScreen;
