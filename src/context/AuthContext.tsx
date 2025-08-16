import React, { createContext, useState, useEffect, ReactNode } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { getAuth, signInWithEmailAndPassword, signOut, User, onAuthStateChanged } from 'firebase/auth';
import app, { firestore } from '../../firebaseConfig'; // Certifique-se de que o firebaseConfig está configurado corretamente


// Tipo para o contexto de autenticação
interface AuthContextType {
  user: any | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isLoading: boolean;
}

export const AuthContext = createContext<AuthContextType | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true); 
  const auth = getAuth(app); // Obtenha a instância de autenticação associada ao app Firebase

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          // Busca os dados adicionais do Firestore
          const userDocRef = doc(firestore, 'users', firebaseUser.uid);
          const docSnapshot = await getDoc(userDocRef);

          if (docSnapshot.exists()) {
            // Combina os dados do Firebase Authentication com os dados do Firestore
            const userData = {
              uid: firebaseUser.uid,
              email: firebaseUser.email,
              ...docSnapshot.data(), // Inclui todos os dados do Firestore
            };
            setUser(userData);
          } else {
            setUser(firebaseUser); // Caso o documento no Firestore não exista
          }
        } catch (error) {
          console.error('Erro ao buscar dados do Firestore:', error);
        }
      } else {
        setUser(null); // Nenhum usuário logado
      }

      setIsLoading(false); // Concluiu o carregamento
    });

    return () => unsubscribe();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // setUser(response.user);
    } catch (error) {
      console.error('Erro ao fazer login:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};
