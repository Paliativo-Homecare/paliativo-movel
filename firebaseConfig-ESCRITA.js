import { initializeApp } from 'firebase/app';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirestore } from 'firebase/firestore';

// const firebaseConfig = {
//     apiKey: "AIzaSyDrR1ORs_S-LAHvI7F8ygwa5vY_mEVNRng",
//     authDomain: "controlepaliativotest.firebaseapp.com",
//     databaseURL: "https://controlepaliativotest.firebaseio.com",
//     projectId: "controlepaliativotest",
//     storageBucket: "controlepaliativotest.firebasestorage.app",
//     messagingSenderId: "96389126058",
//     appId: "1:96389126058:web:75e16252c77b2c5c637dd3",
//     measurementId: "G-23D4FYWC48"
// };

const firebaseConfig = {
  apiKey: "AIzaSyDOLWuqUQ4t_mTXp-YOok3thV0KivuRUcU",
  authDomain: "paliativo-desempenho.firebaseapp.com",
  projectId: "paliativo-desempenho",
  storageBucket: "paliativo-desempenho.firebasestorage.app",
  messagingSenderId: "728733091158",
  appId: "1:728733091158:web:5a2339215778d7d7b482f7",
  measurementId: "G-SW8SRNER82"
};


const app = initializeApp(firebaseConfig);
// Configura o Auth com AsyncStorage
export const auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
  
// Configura o Firestore, caso necessário
export const firestore = getFirestore(app);


export default app;
