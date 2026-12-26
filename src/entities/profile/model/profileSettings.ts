export type Location = { id: number; name: string; code?: string };

export type ProfileSettings = {
  username: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  countryId: string;
  cityId: string;
  countryName: string;
  cityName: string;
  aboutMe: string;
};

export type PublicProfile = {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  aboutMe: string;
  avatarUrl?: string;
  publicationsCount: number;
  followersCount: number;
  followingCount: number;
};

export function calculateAge(date: Date, today = new Date()) {
  let age = today.getFullYear() - date.getFullYear();
  if (
    today.getMonth() < date.getMonth() ||
    (today.getMonth() === date.getMonth() && today.getDate() < date.getDate())
  )
    age -= 1;
  return age;
}

export const profileValidation = {
  username: {
    required: 'Username is required',
    minLength: { value: 6, message: 'Username must contain at least 6 characters' },
    maxLength: { value: 30, message: 'Username must contain no more than 30 characters' },
    pattern: { value: /^[0-9A-Za-z_-]+$/, message: 'Use Latin letters, numbers, _ or -' },
  },
  firstName: {
    required: 'First name is required',
    minLength: { value: 1, message: 'First name is required' },
    maxLength: { value: 50, message: 'Use no more than 50 characters' },
    pattern: { value: /^[A-Za-zА-Яа-яЁё]+$/, message: 'Use Latin or Russian letters' },
  },
  lastName: {
    required: 'Last name is required',
    minLength: { value: 1, message: 'Last name is required' },
    maxLength: { value: 50, message: 'Use no more than 50 characters' },
    pattern: { value: /^[A-Za-zА-Яа-яЁё]+$/, message: 'Use Latin or Russian letters' },
  },
  aboutMe: { maxLength: { value: 200, message: 'Use no more than 200 characters' } },
};
