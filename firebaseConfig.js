import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
    apiKey: "AIzaSyDrR1ORs_S-LAHvI7F8ygwa5vY_mEVNRng",
    authDomain: "controlepaliativotest.firebaseapp.com",
    databaseURL: "https://controlepaliativotest.firebaseio.com",
    projectId: "controlepaliativotest",
    storageBucket: "controlepaliativotest.firebasestorage.app",
    messagingSenderId: "96389126058",
    appId: "1:96389126058:web:75e16252c77b2c5c637dd3",
    measurementId: "G-23D4FYWC48"
};

const app = initializeApp(firebaseConfig);
// Configura o Auth com AsyncStorage
export const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
  
// Configura o Firestore, caso necessário
export const firestore = getFirestore(app);


export default app;
