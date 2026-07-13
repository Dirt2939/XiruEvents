let currentUser = null;

export function setSessionUser(user) {
  currentUser = user;
}

export function getSessionUser() {
  return currentUser;
}
