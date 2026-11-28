import { AuthApi } from '@chatlogix/auth';

const API_URL = import.meta.env.VITE_API_URL || 'https://chatlogix.in/api';

export const authApi = new AuthApi({
  baseURL: API_URL,
});

