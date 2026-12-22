import type { Me } from '@beauty/contract';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, setApiToken, setSessionLostHandler } from '@/api/client';
import { storage } from './storage';

const TOKEN_KEY = 'session-token';

interface Session {
  /** Null for a guest. */
  me: Me | null;
  /** False until the saved session has been checked. */
  ready: boolean;
  signIn: (token: string, me: Me) => Promise<void>;
  /** Forgets the session on this device; the server is told as well when it can be reached. */
  signOut: () => Promise<void>;
  setMe: (me: Me) => void;
  /** Fetches the latest reliability and role; keeps what is known if that fails. */
  refresh: () => Promise<void>;
}

const SessionContext = createContext<Session | null>(null);

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('SessionProvider is missing');
  return session;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const forget = useCallback(async () => {
    setApiToken(null);
    setMe(null);
    // Nothing personal may stay in memory for the next person on this phone.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'config' });
    await storage.remove(TOKEN_KEY);
  }, [queryClient]);

  useEffect(() => {
    setSessionLostHandler(() => void forget());
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;

    async function restore() {
      try {
        const saved = await api.get<Me>('/me');
        if (active) setMe(saved);
      } catch (error) {
        // Without a connection the token stays: the person is still signed in and we try again.
        if (active && error instanceof ApiError && error.code !== 'unauthorized') {
          retry = setTimeout(() => void restore(), 10_000);
        }
      }
      if (active) setReady(true);
    }

    storage
      .get(TOKEN_KEY)
      .catch(() => null)
      .then((token) => {
        if (!active) return;
        if (!token) return setReady(true);
        setApiToken(token);
        return restore();
      })
      .catch(() => setReady(true));
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [forget]);

  const actions = useMemo(
    () => ({
      setMe,
      signIn: async (token: string, user: Me) => {
        await storage.set(TOKEN_KEY, token);
        setApiToken(token);
        setMe(user);
      },
      refresh: async () => {
        const latest = await api.get<Me>('/me').catch(() => null);
        if (latest) setMe((old) => (old?.id === latest.id ? latest : old));
      },
      signOut: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        await forget();
      },
    }),
    [forget],
  );
  const value = useMemo<Session>(() => ({ me, ready, ...actions }), [me, ready, actions]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
