export function publicProfile(id, username, publicationsCount) {
  return {
    id,
    username,
    firstName: null,
    lastName: null,
    aboutMe: null,
    avatarUrl: null,
    followingCount: 0,
    followersCount: 0,
    publicationsCount,
  };
}
