import type {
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

export const useMaster = (ref: string) =>
  useQuery({ queryKey: keys.master(ref), queryFn: () => api.get<MasterProfile>(`/masters/${ref}`) });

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
  query: { serviceId?: string; rescheduleBookingId?: string },
) {
  return useQuery({
    queryKey: keys.availability(path ?? '', query),
    queryFn: () => api.get<AvailabilityResponse>(path!, query),
    enabled: path !== null,
    staleTime: 0,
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
  useCalendarMutation((body: { serviceId: string; startsAt: string; idempotencyKey: string }) =>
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

export const useFeed = (cityId: string | undefined, tag: string | undefined) =>
  useInfiniteQuery({
    queryKey: [...keys.works, 'feed', cityId, tag ?? ''],
    queryFn: ({ pageParam }) => api.get<FeedResponse>('/feed', { cityId, tag, cursor: pageParam }),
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
