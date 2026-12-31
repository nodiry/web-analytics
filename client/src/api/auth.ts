import type { User, Website } from '@/components/types';
import { apiDelete, apiPost, apiPut } from './client';

interface Ticket {
  ticket: string;
  minutes: number;
}

export const authApi = {
  signIn: (email: string) => apiPost<Ticket>('auth/signin', { email }),
  signUp: (email: string, username: string) => apiPost<Ticket>('auth/signup', { email, username }),
  verify: (ticket: string, code: string) =>
    apiPost<{ user: User; web: Website[] }>('auth/verify', { ticket, code }),
  logout: () => apiPost<void>('auth/logout', {}),
  updateProfile: (firstname: string, lastname: string) =>
    apiPut<{ user: User }>('auth/user', { firstname, lastname }),
  deleteProfile: () => apiDelete<void>('auth/user'),
};
