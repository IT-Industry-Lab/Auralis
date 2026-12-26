import { useQuery } from '@tanstack/react-query';
import { getCities, getCountries, getProfileSettings, getPublicProfile } from '../api/profile';
import { getAccessToken } from '@/features/auth';

export const profileSettingsKey = (userId: string) => ['users', 'profile', 'me', userId] as const;
export const publicProfileKey = (userId: string) => ['users', 'profile', userId] as const;
export const countriesKey = (search: string) => ['locations', 'countries', search] as const;
export const citiesKey = (countryId: string, search: string) =>
  ['locations', 'countries', countryId, 'cities', search] as const;

export function useProfileSettingsQuery(userId: string, enabled = true) {
  return useQuery({
    queryKey: profileSettingsKey(userId),
    queryFn: ({ signal }) => getProfileSettings(getAccessToken(), signal),
    enabled,
    retry: false,
    staleTime: 0,
  });
}

export function useCountriesQuery(search: string) {
  return useQuery({
    queryKey: countriesKey(search),
    queryFn: ({ signal }) => getCountries(search, signal),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCitiesQuery(countryId: string, search: string) {
  return useQuery({
    queryKey: citiesKey(countryId, search),
    queryFn: ({ signal }) => getCities(countryId, search, signal),
    enabled: Boolean(countryId),
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

export function usePublicProfileQuery(userId: string | undefined) {
  return useQuery({
    queryKey: publicProfileKey(userId ?? ''),
    queryFn: ({ signal }) => getPublicProfile(userId!, signal),
    enabled: Boolean(userId),
    retry: false,
    staleTime: 30 * 1000,
  });
}
