import { API_BASE_URL } from '@/shared/api';

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() || null : null;
}

export async function getPublicProfile(userId: string, signal: AbortSignal) {
  const response = await fetch(`${API_BASE_URL}/users/${encodeURIComponent(userId)}/profile`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
  });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error('Could not load profile');

  const data: unknown = await response.json();
  if (
    !data ||
    typeof data !== 'object' ||
    !('id' in data) ||
    data.id !== Number(userId) ||
    !('username' in data) ||
    !('aboutMe' in data) ||
    !('avatarUrl' in data) ||
    !('publicationsCount' in data) ||
    !isCount(data.publicationsCount) ||
    !('followingCount' in data) ||
    !isCount(data.followingCount) ||
    !('followersCount' in data) ||
    !isCount(data.followersCount)
  ) {
    throw new Error('Invalid public profile');
  }
  const avatar = text(data.avatarUrl);
  return {
    username: text(data.username),
    aboutMe: text(data.aboutMe),
    avatarUrl: avatar && /^https?:\/\//i.test(avatar) && URL.canParse(avatar) ? avatar : null,
    publicationsCount: data.publicationsCount,
    followingCount: data.followingCount,
    followersCount: data.followersCount,
  };
}
