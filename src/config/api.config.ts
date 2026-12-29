// Configuración de la API del backend
export const PRODUCTION_BASE_URL = 'https://web-production-4cbab.up.railway.app';

const getResolvedBaseUrl = (): string => {
  if (process.env.REACT_APP_API_URL) {
    return process.env.REACT_APP_API_URL;
  }
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol;
    const host = window.location.hostname;
    // En Capacitor nativo (Android/iOS), usar siempre el servidor de producción en Railway
    if (protocol === 'capacitor:' || (protocol === 'https:' && host === 'localhost')) {
      return PRODUCTION_BASE_URL;
    }
    // Si no es localhost, usar el mismo origen (Railway)
    if (
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      !host.startsWith('192.168.') &&
      !host.startsWith('10.')
    ) {
      return window.location.origin;
    }
  }
  return 'http://localhost:5000';
};

export const API_CONFIG = {
  get baseUrl() {
    return getResolvedBaseUrl();
  }
};

export const getApiUrl = (endpoint: string) => {
  const base = API_CONFIG.baseUrl.replace(/\/+$/, '');
  const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${base}${path}`;
};
