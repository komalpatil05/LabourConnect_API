import type { User } from '@supabase/supabase-js';

export type UserRole = 'labour' | 'employer';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  role: UserRole;
  created_at: string;
}

export interface AuthSessionPayload {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
}

export interface AuthContext {
  accessToken: string;
  user: User;
  profile: UserProfile;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}
