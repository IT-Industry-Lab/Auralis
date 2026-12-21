export const ROUTES = {
  home: '/',
  feed: '/feed',
  create: '/create',
  profile: '/profile',
  profileById: (id: string) => `/profile/${encodeURIComponent(id)}`,
  messenger: '/messenger',
  search: '/search',
  statistics: '/statistics',
  favorites: '/favorites',
  signIn: '/sign-in',
  forgotPassword: '/forgot-password',

  register: '/register',
  verifyEmail: '/verify-email',
  termsOfService: '/terms-of-service',
  privacyPolicy: '/privacy-policy',
} as const;
