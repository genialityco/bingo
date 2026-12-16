import axios from "axios";
import { auth } from "../firebase-config";

// URL del backend. (Antes se elegía con import.meta.env.NODE_ENV, que Vite
// nunca define, así que siempre terminaba usando esta variable.)
const API_BASE_URL = import.meta.env.VITE_APP_URL_DEPLOYMENT;

const createAxiosInstance = (baseURL) => {
  const api = axios.create({ baseURL });

  // Cada petición lleva el ID token de Firebase: el backend decide con él qué
  // puede hacer el usuario (jugador anónimo u organizador). El SDK lo renueva
  // solo antes de que expire.
  api.interceptors.request.use(async (config) => {
    const user = auth.currentUser;
    if (user) {
      const token = await user.getIdToken();
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  });

  return api;
};

const apiBingo = createAxiosInstance(`${API_BASE_URL}/bingos`);
const apiBingoTemplate = createAxiosInstance(`${API_BASE_URL}/bingoTemplate`);
const apiBingoFigures = createAxiosInstance(`${API_BASE_URL}/figure`);
const apiBingoCardboard = createAxiosInstance(`${API_BASE_URL}/cardboard`);
const apiAssistant = createAxiosInstance(`${API_BASE_URL}/assistant`);

export { apiBingoTemplate, apiBingo, apiBingoFigures, apiBingoCardboard, apiAssistant };
