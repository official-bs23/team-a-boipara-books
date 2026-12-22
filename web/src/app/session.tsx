import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, session } from '../lib/api';

export type Role = 'owner' | 'manager' | 'salesperson' | 'staff';

export interface Me {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  trained_for_schools: boolean;
}

interface SessionState {
  /** The signed-in person, null when nobody is, undefined while we find out. */
  me: Me | null | undefined;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);
const loadMe = () => api.get<Me>('/me');

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);

  useEffect(() => {
    session.onSignedOut(() => setMe(null));
    session
      .resume()
      .then((resumed) => (resumed ? loadMe() : null))
      .then(setMe)
      .catch(() => setMe(null));
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    await session.signIn(email, password);
    setMe(await loadMe());
  }, []);

  const signOut = useCallback(async () => {
    await session.signOut();
    setMe(null);
  }, []);

  const value = useMemo(() => ({ me, signIn, signOut }), [me, signIn, signOut]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const state = useContext(SessionContext);
  if (!state) throw new Error('useSession needs SessionProvider');
  return state;
}

/** The signed-in person, for pages inside the layout. */
export function useMe(): Me {
  const { me } = useSession();
  if (!me) throw new Error('useMe needs a signed-in person');
  return me;
}
