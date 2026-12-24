// Inicio de sesión igual que el panel: POST al login del backend, que devuelve access_token.
// Las credenciales y el token no se registran ni se devuelven al navegador.
import axios from 'axios';
import { config } from '../config.js';

const LOGIN_URL = 'https://backend.smartwaypanel.com/api/user/login/';

/** Pide el token con usuario y contraseña del .env. Lanza error si falla. */
async function loginSmartway(): Promise<string> {
  const { username, password } = config.smartwayLogin;
  if (!username || !password) throw new Error('Faltan SMARTWAY_USERNAME o SMARTWAY_PASSWORD en .env.');
  const res = await axios.post<{ access_token?: string }>(LOGIN_URL, { username, password }, { timeout: 15_000 });
  const token = res.data?.access_token;
  if (!token) throw new Error('El login de SmartWay no devolvió access_token.');
  return token;
}

// Una sola promesa compartida: si varias consultas llegan juntas, todas esperan el mismo login.
let pending: Promise<string> | null = null;

/** Token vigente: se reutiliza entre consultas y solo se pide de nuevo si no hay uno o si SmartWay lo rechazó. */
export function getSmartwayToken(): Promise<string> {
  pending ??= loginSmartway().catch((err) => {
    pending = null; // si falla, la próxima consulta vuelve a intentar
    throw err;
  });
  return pending;
}

/** Descarta el token (tras un 401 o 403) para que la próxima consulta pida uno nuevo. */
export function clearSmartwayToken() {
  pending = null;
}
