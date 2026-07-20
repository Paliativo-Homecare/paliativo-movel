import axios from "axios";
import { auth, firestore } from "../../firebaseConfig";
import { getDoc, doc, loadBundle } from "firebase/firestore";
import { Platform } from "react-native";

// 🔧 flag para alternar entre local e ngrok
const USE_LOCAL_BACKEND = false; // <= altere aqui

// URL local (já existente)
const host = Platform.OS === "android" ? "10.0.2.2" : "localhost";
const LOCAL_API_BASE_URL = `http://${host}:4000/api`;

// busca a URL do ngrok no Firestore (já com sua instância)
async function fetchBackendUrlOnce(): Promise<string> {
  const ref = doc(firestore, "config", "API_URL");
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("config/API_URL não encontrado no Firestore");
  const url = snap.data().url as string | undefined; 
  if (!url) throw new Error("Campo baseUrl ausente em config/backend");
  return url.endsWith("/api") ? url : `${url}/api`;
}

const API = axios.create({ timeout: 10000 });

let initialized = false;
let initPromise: Promise<void> | null = null;

function ensureInit(): Promise<void> {
  if (USE_LOCAL_BACKEND) {
    API.defaults.baseURL = LOCAL_API_BASE_URL;
    initialized = true;
    return Promise.resolve();
  }

  if (initialized) return Promise.resolve();
  if (!initPromise) {
    initPromise = (async () => {
      const baseUrl = await fetchBackendUrlOnce();
      console.log('baseUlr', baseUrl);
      
      API.defaults.baseURL = baseUrl;
      initialized = true;
    })();
  }
  return initPromise;
}

API.interceptors.response.use(
  r => r,
  e => {
    if (e?.response?.status === 403) {
      console.log("[API 403] url:", e.config?.url, "hasAuth:", !!e.config?.headers?.Authorization);
    }
    return Promise.reject(e);
  }
);


API.interceptors.request.use(
  async (config) => {
    if (!initialized) {
      await ensureInit();
    }

    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
    if (config.headers) {
        (config.headers as any)['Authorization'] = `Bearer ${token}`;
      } else {
        config.headers = { Authorization: `Bearer ${token}` } as any;
      }
     console.log('[TOKEN ->]', token);
    }
   
    
    const fullUrl = `${config.baseURL ?? ""}${config.url ?? ""}`;
      console.log("[API →]", (config.method || "get").toUpperCase(), fullUrl);
    return config;
  },
  (error) => Promise.reject(error),
);



export async function ensureBaseURL() {
  if (API.defaults.baseURL) return; // já definido, não repete

  if (USE_LOCAL_BACKEND) {
    // Localhost ou emulador
    const host = Platform.OS === "android" ? "10.0.2.2" : "localhost";
    API.defaults.baseURL = `http://${host}:4000/api`;
    console.log("[ensureBaseURL] usando LOCAL:", API.defaults.baseURL);
  } else {
    // Busca do Firestore (ngrok)
    try {
      const snap = await getDoc(doc(firestore, "config", "API_URL"));
      const remote = snap.exists() ? (snap.data() as any).url : null;
      if (remote) {
        API.defaults.baseURL = remote.endsWith("/api") ? remote : `${remote}/api`;
        console.log("[ensureBaseURL] usando NGROK:", API.defaults.baseURL);
      } else {
        throw new Error("config/API_URL.url não encontrado");
      }
    } catch (e) {
      console.error("[ensureBaseURL] falhou em buscar ngrok, fallback para local:", e);
      const host = Platform.OS === "android" ? "10.0.2.2" : "localhost";
      API.defaults.baseURL = `http://${host}:4000/api`;
    }
  }
}

export default API;
