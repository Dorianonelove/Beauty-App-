import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createQueryClient } from '@/api/queries';
import BookScreen from '@/app/book/[masterId]';
import { SessionProvider } from '@/lib/session';

const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush, canGoBack: () => true, back: jest.fn() }),
  useLocalSearchParams: () => ({ masterId: 'm1' }),
  useFocusEffect: jest.fn(),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
let mockToken: string | null = 'token';
jest.mock('@/lib/storage', () => ({
  storage: { get: async () => mockToken, set: jest.fn(), remove: jest.fn() },
}));

const slot = { startsAt: '2026-06-02T09:00:00.000Z', date: '2026-06-02', time: '12:00' };
const answers: Record<string, unknown> = {
  '/me': { id: 'u1', phone: '+79990000000', name: 'Катя', isMaster: false, reliability: null },
  '/bookings': { today: '2026-06-01', items: [] },
  '/masters/m1': {
    id: 'm1',
    name: 'Алина',
    district: 'Центр',
    services: [
      {
        id: 's1',
        category: 'nails',
        title: 'Маникюр',
        priceMinor: 190_000,
        currency: 'RUB',
        durationMin: 90,
      },
    ],
  },
  '/masters/m1/availability': {
    today: '2026-06-01',
    days: [{ date: '2026-06-02', isWorkingDay: true, slots: [slot] }],
  },
};

let post: jest.Mock;
let client: ReturnType<typeof createQueryClient>;
// Cached data keeps cleanup timers that would hold the test process open.
afterEach(() => client.clear());
const json = (status: number, body: unknown) => ({ status, json: async () => body });

beforeEach(() => {
  jest.clearAllMocks();
  mockToken = 'token';
  post = jest.fn();
  global.fetch = jest.fn(async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace('/v1', '');
    return init.method === 'POST' ? post(path, JSON.parse(init.body as string)) : json(200, answers[path]);
  }) as unknown as typeof fetch;
});

async function openAndPickTime() {
  client = createQueryClient();
  await render(
    <QueryClientProvider client={client}>
      <SessionProvider>
        <BookScreen />
      </SessionProvider>
    </QueryClientProvider>,
  );
  await fireEvent.press(await screen.findByLabelText('12:00'));
}
const submit = () => fireEvent.press(screen.getByLabelText('Записаться'));

it('repeats the same request after a lost connection instead of booking twice', async () => {
  post.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(json(200, { id: 'b1' }));
  await openAndPickTime();
  await submit();
  expect(await screen.findByText(/Нет связи/)).toBeTruthy();
  await submit();
  await waitFor(() =>
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/booked/[id]', params: { id: 'b1' } }),
  );
  const [first, second] = post.mock.calls.map(([, body]) => body);
  expect(first).toMatchObject({ serviceId: 's1', startsAt: slot.startsAt });
  expect(second).toEqual(first);
});

it('explains that the time is taken and asks to choose again', async () => {
  post.mockResolvedValueOnce(json(409, { error: { code: 'slot_taken', message: '' } }));
  await openAndPickTime();
  await submit();
  expect(await screen.findByText('Это время уже занято, выберите другое.')).toBeTruthy();
  expect(screen.getByText('Выберите время')).toBeTruthy();
  expect(mockReplace).not.toHaveBeenCalled();
});

it('asks a guest to sign in only at the last step', async () => {
  mockToken = null;
  await openAndPickTime();
  expect(mockPush).not.toHaveBeenCalled();
  await submit();
  expect(mockPush).toHaveBeenCalledWith('/login');
  expect(post).not.toHaveBeenCalled();
});
