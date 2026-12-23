import type { Me } from '@beauty/contract';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, ApiError, setApiToken, setSessionLostHandler } from '@/api/client';
import { storage } from './storage';

const TOKEN_KEY = 'session-token';
/** What a guest asked to be called. After sign-in the name lives on the server. */
const NAME_KEY = 'guest-name';
const INTRODUCED_KEY = 'introduced';

interface Session {
  /** Null for a guest. */
  me: Me | null;
  /** How to address the person, known even before they sign in. */
  name: string | null;
  /** False until the person has given a name or skipped that step on the first start. */
  introduced: boolean;
  /** Keeps the name in the account, or on this phone for a guest, who may also clear it. */
  saveName: (name: string) => Promise<void>;
  skipName: () => void;
  /** False until the saved session has been checked. */
  ready: boolean;
  /** Returns the person as they are after sign-in, with the name they gave as a guest. */
  signIn: (token: string, me: Me) => Promise<Me>;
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
  const [guestName, setGuestName] = useState<string | null>(null);
  const [introduced, setIntroduced] = useState(false);
  const [ready, setReady] = useState(false);
  const signedIn = me !== null;

  const forget = useCallback(async () => {
    setApiToken(null);
    setMe(null);
    setGuestName(null);
    // Nothing personal may stay in memory for the next person on this phone.
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== 'config' });
    await Promise.all([storage.remove(TOKEN_KEY), storage.remove(NAME_KEY)]);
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

    const read = (key: string) => storage.get(key).catch(() => null);
    Promise.all([read(TOKEN_KEY), read(NAME_KEY), read(INTRODUCED_KEY)])
      .then(([token, name, passed]) => {
        if (!active) return;
        setGuestName(name);
        setIntroduced(passed !== null);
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

  const passIntroduction = useCallback(() => {
    setIntroduced(true);
    void storage.set(INTRODUCED_KEY, 'yes').catch(() => undefined);
  }, []);

  const actions = useMemo(
    () => ({
      setMe,
      signIn: async (token: string, user: Me) => {
        await storage.set(TOKEN_KEY, token);
        setApiToken(token);
        let person = user;
        if (!user.name && guestName) {
          // If this fails, the login screen asks for the name again.
          person = await api.patch<Me>('/me', { name: guestName }).catch(() => user);
        }
        setMe(person);
        return person;
      },
      saveName: async (name: string) => {
        if (signedIn) setMe(await api.patch<Me>('/me', { name }));
        else {
          setGuestName(name || null);
          await (name ? storage.set(NAME_KEY, name) : storage.remove(NAME_KEY)).catch(() => undefined);
        }
        passIntroduction();
      },
      skipName: passIntroduction,
      refresh: async () => {
        const latest = await api.get<Me>('/me').catch(() => null);
        if (latest) setMe((old) => (old?.id === latest.id ? latest : old));
      },
      signOut: async () => {
        await api.post('/auth/logout').catch(() => undefined);
        await forget();
      },
    }),
    [forget, passIntroduction, guestName, signedIn],
  );
  const value = useMemo<Session>(
    () => ({
      me,
      name: me ? me.name : guestName,
      introduced: introduced || !!me?.name,
      ready,
      ...actions,
    }),
    [me, guestName, introduced, ready, actions],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
