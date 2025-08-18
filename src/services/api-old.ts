// import axios from 'axios';
// import { getAuth } from 'firebase/auth';
// import { Platform } from 'react-native';



// const host = Platform.OS === 'android'
//   ? '10.0.2.2'    // Android Emulator
//   : 'localhost'; // iOS Simulator / web

// const API_BASE_URL = `http://${host}:4000/api`;

// const API = axios.create({
//   baseURL: API_BASE_URL,
//   timeout: 10000,
// });

// API.interceptors.request.use(
//   async config => {
//     const user = getAuth().currentUser;
//     if (user) {
//       const token = await user.getIdToken();
//       // console.log('token', token);
      
//       if (config.headers) {
//         (config.headers as any)['Authorization'] = `Bearer ${token}`;
//       } else {
//         config.headers = { Authorization: `Bearer ${token}` } as any;
//       }
//     }
//     return config;
//   },
//   error => Promise.reject(error),
// );

// export default API;
