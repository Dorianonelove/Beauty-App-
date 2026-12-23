import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { createQueryClient } from '@/api/queries';
import { NameForm } from '@/features/NameForm';
import { I18nProvider } from '@/i18n';
import { SessionProvider, useSession } from '@/lib/session';

const mockSaved = new Map<string, string>();
jest.mock('expo-router', () => ({ useRouter: () => ({ canGoBack: () => true, back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/lib/storage', () => ({
  storage: {
    get: async (key: string) => mockSaved.get(key) ?? null,
    set: async (key: string, value: string) => void mockSaved.set(key, value),
    remove: async (key: string) => void mockSaved.delete(key),
  },
}));

const client = createQueryClient();
const fetchMock = jest.fn();
const person = { id: 'u1', phone: '+38267000000', name: null, isMaster: false, reliability: null };

/** The first start: the name step, then whatever the app shows. */
function App() {
  const { ready, introduced, name, signIn, signOut } = useSession();
  if (!ready) return null;
  if (!introduced) return <NameForm first />;
  return (
    <>
      <Text>{`name: ${name}`}</Text>
      <Text onPress={() => void signIn('token', person)}>sign in</Text>
      <Text onPress={() => void signOut()}>sign out</Text>
    </>
  );
}
const open = () =>
  render(
    <QueryClientProvider client={client}>
      <I18nProvider>
        <SessionProvider>
          <App />
        </SessionProvider>
      </I18nProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  mockSaved.clear();
  mockSaved.set('language', 'ru');
  fetchMock.mockReset().mockImplementation(async (_url: string, init: { body?: string }) => ({
    status: 200,
    json: async () => ({ ...person, ...(init.body ? JSON.parse(init.body) : {}) }),
  }));
  global.fetch = fetchMock;
});
afterEach(() => client.clear());

it('remembers the name of a guest and moves it into the account', async () => {
  await open();
  await fireEvent.changeText(await screen.findByLabelText('Имя или ник'), ' Оля ');
  await fireEvent.press(screen.getByText('Продолжить'));
  expect(await screen.findByText('name: Оля')).toBeTruthy();
  expect(fetchMock).not.toHaveBeenCalled();
  expect(mockSaved.get('guest-name')).toBe('Оля');

  await fireEvent.press(screen.getByText('sign in'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
  expect(fetchMock.mock.calls[0]![1]).toMatchObject({ method: 'PATCH', body: '{"name":"Оля"}' });
  expect(await screen.findByText('name: Оля')).toBeTruthy();

  await fireEvent.press(screen.getByText('sign out'));
  expect(await screen.findByText('name: null')).toBeTruthy();
  expect(mockSaved.has('guest-name')).toBe(false);
});

it('asks once, even when the step is skipped', async () => {
  const { unmount } = await open();
  await fireEvent.press(await screen.findByText('Пропустить'));
  expect(await screen.findByText('name: null')).toBeTruthy();
  await unmount();
  await open();
  expect(await screen.findByText('name: null')).toBeTruthy();
});
