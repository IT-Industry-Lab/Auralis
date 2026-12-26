import { API_BASE_URL } from '@/shared/api';
import type { Location, ProfileSettings, PublicProfile } from '../model/profileSettings';

const usersUrl = `${API_BASE_URL}/users`;
const locationsUrl = `${API_BASE_URL}/locations`;

export class ProfileApiError extends Error {
  constructor(readonly status: number) {
    super(`Profile request failed (${status})`);
  }
}

async function request(url: string, signal?: AbortSignal, token?: string) {
  const response = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new ProfileApiError(response.status);
  return response.json() as Promise<unknown>;
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('Invalid profile response');
  return value as Record<string, unknown>;
}

function text(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback;
}

function location(value: unknown): Location | null {
  if (value === null || value === undefined) return null;
  const data = record(value);
  if (
    typeof data.id !== 'number' ||
    !Number.isSafeInteger(data.id) ||
    typeof data.name !== 'string'
  ) {
    throw new Error('Invalid location response');
  }
  return {
    id: data.id,
    name: data.name,
    ...(typeof data.code === 'string' ? { code: data.code } : {}),
  };
}

function parseSettings(value: unknown): ProfileSettings {
  const data = record(value);
  const country = location(data.country);
  const city = location(data.city);
  return {
    username: text(data.username),
    firstName: text(data.firstName),
    lastName: text(data.lastName),
    dateOfBirth: text(data.dateOfBirth),
    countryId: country ? String(country.id) : '',
    cityId: city ? String(city.id) : '',
    countryName: country?.name ?? '',
    cityName: city?.name ?? '',
    aboutMe: text(data.aboutMe),
  };
}

function parseLocations(value: unknown): Location[] {
  if (!Array.isArray(value)) throw new Error('Invalid locations response');
  return value.map((item) => {
    const parsed = location(item);
    if (!parsed) throw new Error('Invalid locations response');
    return parsed;
  });
}

export async function getProfileSettings(token: string | null, signal: AbortSignal) {
  if (!token) throw new ProfileApiError(401);
  return parseSettings(await request(`${usersUrl}/profile`, signal, token));
}

export async function updateProfileSettings(values: ProfileSettings, token: string | null) {
  if (!token) throw new ProfileApiError(401);
  const response = await fetch(`${usersUrl}/profile`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      username: values.username,
      firstName: values.firstName,
      lastName: values.lastName,
      dateOfBirth: values.dateOfBirth,
      countryId: values.countryId ? Number(values.countryId) : null,
      cityId: values.cityId ? Number(values.cityId) : null,
      aboutMe: values.aboutMe,
    }),
  });
  if (!response.ok) throw new ProfileApiError(response.status);
  return parseSettings(await response.json());
}

export async function uploadProfileAvatar(file: Blob, token: string | null) {
  if (!token) throw new ProfileApiError(401);
  const body = new FormData();
  body.append('file', file, 'avatar.jpg');
  const response = await fetch(`${usersUrl}/profile/avatar`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new ProfileApiError(response.status);
  const data = record(await response.json());
  const avatarUrl = text(data.avatarUrl);
  if (!avatarUrl) throw new Error('Invalid avatar response');
  return avatarUrl;
}

export async function deleteProfileAvatar(token: string | null) {
  if (!token) throw new ProfileApiError(401);
  const response = await fetch(`${usersUrl}/profile/avatar`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new ProfileApiError(response.status);
}

export async function getCountries(search: string, signal: AbortSignal) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  const suffix = params.size ? `?${params}` : '';
  return parseLocations(await request(`${locationsUrl}/countries${suffix}`, signal));
}

export async function getCities(countryId: string, search: string, signal: AbortSignal) {
  const params = new URLSearchParams();
  if (search.trim()) params.set('search', search.trim());
  const suffix = params.size ? `?${params}` : '';
  return parseLocations(
    await request(
      `${locationsUrl}/countries/${encodeURIComponent(countryId)}/cities${suffix}`,
      signal
    )
  );
}

export async function getPublicProfile(
  userId: string,
  signal: AbortSignal
): Promise<PublicProfile> {
  const data = record(await request(`${usersUrl}/${encodeURIComponent(userId)}/profile`, signal));
  const id = data.id;
  const counts = [data.publicationsCount, data.followersCount, data.followingCount];
  if (
    (typeof id !== 'string' && typeof id !== 'number') ||
    counts.some((count) => typeof count !== 'number' || !Number.isSafeInteger(count))
  ) {
    throw new Error('Invalid public profile response');
  }
  return {
    id: String(id),
    username: text(data.username),
    firstName: text(data.firstName),
    lastName: text(data.lastName),
    aboutMe: text(data.aboutMe),
    avatarUrl: text(data.avatarUrl) || undefined,
    publicationsCount: counts[0] as number,
    followersCount: counts[1] as number,
    followingCount: counts[2] as number,
  };
}
