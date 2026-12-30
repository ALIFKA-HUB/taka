import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  fetchMeRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
} from '@/features/auth/api/auth-api';
import type { AuthUser, RegisterPayload, RegisterResponse, Workspace } from '@/types/api';

interface AuthContextValue {
  user: AuthUser | null;
  workspace: Workspace | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: RegisterPayload) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const me = await fetchMeRequest();
      setUser(me.user);
      setWorkspace(me.workspace);
    } catch {
      setUser(null);
      setWorkspace(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (email: string, password: string): Promise<AuthUser> => {
    const me = await loginRequest(email, password);
    setUser(me.user);
    setWorkspace(me.workspace);
    return me.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<RegisterResponse> => {
    const res = await registerRequest(payload);
    setUser(res.user);
    setWorkspace(res.workspace);
    try {
      window.localStorage.setItem(`takarmargin-tour-pending-${res.workspace.id}`, '1');
    } catch {
      // ignore storage restrictions
    }
    return res;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
      setWorkspace(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, workspace, isLoading, login, register, logout, refreshSession }),
    [user, workspace, isLoading, login, register, logout, refreshSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
