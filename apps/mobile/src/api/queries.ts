import type {
  ChatResponse,
  ChatSide,
  ChatsResponse,
  ComplaintBody,
  HotResponse,
  NewMessageBody,
  ChatMessage,
  WaitlistResponse,
  CategoryCode,
  AppConfig,
  AvailabilityResponse,
  CatalogQuery,
  CatalogResponse,
  ClientBooking,
  FeedResponse,
  MasterBooking,
  MasterDay,
  MasterProfile,
  MyMaster,
  Review,
  ReviewBody,
  Work,
} from '@beauty/contract';
import {
  keepPreviousData,
  QueryClient,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useSession } from '@/lib/session';
import { api, ApiError } from './client';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        networkMode: 'always',
        retry: (count, error) => error instanceof ApiError && error.code === 'network' && count < 2,
      },
      mutations: { networkMode: 'always' },
    },
  });
}

/* Everything that changes with somebody's calendar shares the "calendar" prefix. */
const keys = {
  config: ['config'],
  calendar: ['calendar'],
  catalog: (q: object) => ['calendar', 'catalog', q],
  master: (ref: string) => ['calendar', 'master', ref],
  availability: (path: string, q: object) => ['calendar', 'availability', path, q],
  bookings: ['calendar', 'bookings'],
  favorites: ['calendar', 'favorites'],
  cabinet: ['calendar', 'cabinet'],
  works: ['works'],
  reviews: (ref: string) => ['reviews', ref],
} as const;

const PAGE = 20;

export const useConfig = () =>
  useQuery({ queryKey: keys.config, queryFn: () => api.get<AppConfig>('/config'), staleTime: 3_600_000 });

export function useCatalog(query: CatalogQuery | null) {
  return useInfiniteQuery({
    queryKey: keys.catalog(query ?? {}),
    queryFn: ({ pageParam }) =>
      api.get<CatalogResponse>('/masters', { ...query, offset: pageParam, limit: PAGE }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, offset) => (offset + PAGE < last.total ? offset + PAGE : undefined),
    placeholderData: keepPreviousData,
    enabled: query !== null,
  });
}

/** Everybody who fits the filters, for the map. */
export const useMapMasters = (query: CatalogQuery | null) =>
  useQuery({
    queryKey: keys.catalog({ ...query, map: true }),
    queryFn: () => api.get<CatalogResponse>('/masters', { ...query, limit: 500 }),
    placeholderData: keepPreviousData,
    enabled: query !== null,
  });

/** How many masters a filter would leave, for the button that closes it. */
export const useMasterCount = (query: CatalogQuery | null) =>
  useQuery({
    queryKey: keys.catalog({ ...query, count: true }),
    queryFn: () => api.get<CatalogResponse>('/masters', { ...query, limit: 1 }),
    placeholderData: keepPreviousData,
    enabled: query !== null,
  }).data?.total;

export const useHotOffers = (
  cityId: string | undefined,
  category: CategoryCode | null,
  point: { lat: number; lng: number } | null,
) =>
  useQuery({
    queryKey: ['calendar', 'hot', cityId, category, point],
    queryFn: () => api.get<HotResponse>('/hot', { cityId, category: category ?? undefined, ...point }),
    placeholderData: keepPreviousData,
    enabled: cityId !== undefined,
  });

export const useMaster = (ref: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: keys.master(ref),
    queryFn: () => api.get<MasterProfile>(`/masters/${ref}`),
  });

export const useReviews = (ref: string) =>
  useInfiniteQuery({
    queryKey: keys.reviews(ref),
    queryFn: ({ pageParam }) =>
      api.get<{ total: number; items: Review[] }>(`/masters/${ref}/reviews`, {
        offset: pageParam,
        limit: PAGE,
      }),
    initialPageParam: 0,
    getNextPageParam: (last, _pages, offset) => (offset + PAGE < last.total ? offset + PAGE : undefined),
  });

/** Free time goes stale quickly, so it is always asked for again when a screen opens. */
export function useAvailability(
  path: string | null,
  query: { serviceIds?: string[]; rescheduleBookingId?: string },
) {
  return useQuery({
    queryKey: keys.availability(path ?? '', query),
    queryFn: () => api.get<AvailabilityResponse>(path!, query),
    enabled: path !== null,
    staleTime: 0,
    // Adding a service keeps the days on the screen while the times are counted again.
    placeholderData: keepPreviousData,
  });
}

export function useFavorites() {
  const { me } = useSession();
  return useQuery({
    queryKey: keys.favorites,
    queryFn: () => api.get<CatalogResponse>('/me/favorites'),
    enabled: me !== null,
  });
}

export function useToggleFavorite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      on ? api.put(`/me/favorites/${id}`) : api.delete(`/me/favorites/${id}`),
    onSettled: () => client.invalidateQueries({ queryKey: keys.favorites }),
  });
}

export function useBookings() {
  const { me } = useSession();
  return useQuery({
    queryKey: keys.bookings,
    queryFn: () => api.get<{ today: string; items: ClientBooking[] }>('/bookings'),
    enabled: me !== null,
  });
}

/** Any change to a calendar refreshes everything that shows free time. */
export function useCalendarMutation<Input, Output>(mutationFn: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => client.invalidateQueries({ queryKey: keys.calendar }),
  });
}

export const useCreateBooking = () =>
  useCalendarMutation((body: { serviceIds: string[]; startsAt: string; idempotencyKey: string }) =>
    api.post<ClientBooking>('/bookings', body),
  );

export function useCreateReview(id: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: ReviewBody) => api.post<ClientBooking>(`/bookings/${id}/review`, body),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: keys.calendar }),
        client.invalidateQueries({ queryKey: ['reviews'] }),
      ]),
  });
}

/* ---------- Works ---------- */

export const useFeed = (cityId: string | undefined, category: CategoryCode | null) =>
  useInfiniteQuery({
    queryKey: [...keys.works, 'feed', cityId, category],
    queryFn: ({ pageParam }) =>
      api.get<FeedResponse>('/feed', { cityId, category: category ?? undefined, cursor: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
    enabled: cityId !== undefined,
  });

export const useMasterWorks = (ref: string) =>
  useQuery({
    queryKey: [...keys.works, 'master', ref],
    queryFn: () => api.get<{ items: Work[] }>(`/masters/${ref}/works`),
  });

export const useSimilarWorks = (id: string) =>
  useQuery({
    queryKey: [...keys.works, 'similar', id],
    queryFn: () => api.get<{ items: Work[] }>(`/works/${id}/similar`),
  });

export function useToggleLike() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      on ? api.put(`/works/${id}/like`) : api.delete(`/works/${id}/like`),
    onSettled: () => client.invalidateQueries({ queryKey: keys.works }),
  });
}

export function useFavoriteWorks() {
  const { me } = useSession();
  return useQuery({
    queryKey: [...keys.works, 'favorites'],
    queryFn: () => api.get<{ items: Work[] }>('/me/favorites/works'),
    enabled: me !== null,
  });
}

export function useToggleFavoriteWork() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) =>
      on ? api.put(`/me/favorites/works/${id}`) : api.delete(`/me/favorites/works/${id}`),
    onSettled: () => client.invalidateQueries({ queryKey: keys.works }),
  });
}

export const useOwnWorks = () =>
  useQuery({
    queryKey: [...keys.works, 'own'],
    queryFn: () => api.get<{ items: Work[] }>('/master/works'),
  });

/** Adding or removing a photo also changes the cover in the catalog and the profile checklist. */
export function useSaveWorks<Input>(mutationFn: (input: Input) => Promise<{ items: Work[] }>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (saved) => {
      client.setQueryData([...keys.works, 'own'], saved);
      return Promise.all([
        client.invalidateQueries({ queryKey: keys.works }),
        client.invalidateQueries({ queryKey: keys.calendar }),
      ]);
    },
  });
}

/* ---------- Waitlist ---------- */

export function useWaitlist() {
  const { me } = useSession();
  return useQuery({
    queryKey: ['calendar', 'waitlist'],
    queryFn: () => api.get<WaitlistResponse>('/me/waitlist'),
    enabled: me !== null,
  });
}

export const useToggleWait = () =>
  useCalendarMutation(
    ({ masterId, date, durationMin }: { masterId: string; date: string; durationMin: number | null }) => {
      const path = `/masters/${masterId}/waitlist/${date}`;
      return durationMin === null ? api.delete(path) : api.put(path, { durationMin });
    },
  );

/* ---------- Chat ---------- */

const chatRoot = (side: ChatSide) => (side === 'client' ? '/chats' : '/master/chats');

export function useChats(side: ChatSide) {
  const { me } = useSession();
  return useQuery({
    queryKey: ['chats', side],
    queryFn: () => api.get<ChatsResponse>(chatRoot(side)),
    enabled: me !== null && (side === 'client' || me.isMaster),
    refetchInterval: 30_000,
  });
}
export const useUnread = (side: ChatSide): number =>
  useChats(side).data?.items.reduce((sum, c) => sum + c.unread, 0) ?? 0;

const chatKey = (side: ChatSide, peerId: string) => ['chats', side, peerId] as const;

/** The first page is the newest one; each next page goes further into the past. */
export const useChat = (side: ChatSide, peerId: string, enabled: boolean) =>
  useInfiniteQuery({
    queryKey: chatKey(side, peerId),
    queryFn: ({ pageParam }) => api.get<ChatResponse>(`${chatRoot(side)}/${peerId}`, { before: pageParam }),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => (last.hasOlder ? last.messages[0]?.id : undefined),
    enabled,
    // Until there are push notifications, an open conversation asks for new messages itself.
    refetchInterval: 5_000,
  });

export function useSendMessage(side: ChatSide, peerId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: NewMessageBody) => api.post<ChatMessage>(`${chatRoot(side)}/${peerId}/messages`, body),
    onSettled: () => client.invalidateQueries({ queryKey: ['chats', side] }),
  });
}

export function useMarkRead(side: ChatSide, peerId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (upTo: number) => api.post(`${chatRoot(side)}/${peerId}/read`, { upTo }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['chats', side], exact: true }),
  });
}

export function useBlockChat(side: ChatSide, peerId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (blocked: boolean) => api.post(`${chatRoot(side)}/${peerId}/block`, { blocked }),
    onSuccess: () => client.invalidateQueries({ queryKey: chatKey(side, peerId) }),
  });
}

export const useComplain = () =>
  useMutation({ mutationFn: (body: ComplaintBody) => api.post('/complaints', body) });

/* ---------- Master's cabinet ---------- */

export function useMyMaster() {
  const { me } = useSession();
  return useQuery({
    queryKey: [...keys.cabinet, 'profile'],
    queryFn: () => api.get<MyMaster>('/master'),
    enabled: me?.isMaster === true,
  });
}

export const useMasterDay = (date: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: [...keys.cabinet, 'day', date ?? 'today'],
    queryFn: () => api.get<MasterDay>('/master/day', { date }),
    placeholderData: keepPreviousData,
    enabled,
  });

export const usePendingRequests = (enabled: boolean) =>
  useQuery({
    queryKey: [...keys.cabinet, 'pending'],
    queryFn: () => api.get<{ items: MasterBooking[] }>('/master/bookings/pending'),
    enabled,
    refetchInterval: 60_000,
  });

export const useMasterBooking = (id: string) =>
  useQuery({
    queryKey: [...keys.cabinet, 'booking', id],
    queryFn: () => api.get<MasterBooking>(`/master/bookings/${id}`),
  });

/** Every change to the profile answers with the whole profile. */
export function useSaveMaster<Input>(mutationFn: (input: Input) => Promise<MyMaster>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (saved) => {
      client.setQueryData([...keys.cabinet, 'profile'], saved);
      return client.invalidateQueries({ queryKey: keys.calendar });
    },
  });
}
