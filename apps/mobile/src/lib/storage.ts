import * as SecureStore from 'expo-secure-store';

/** The session token lives in the system keychain. The web version is in storage.web.ts. */
export const storage = {
  get: (key: string) => SecureStore.getItemAsync(key),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
