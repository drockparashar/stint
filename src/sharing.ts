export const shareUrl = (key: string) => `${location.origin}${location.pathname}#/shared/${key}`;

export const sharedKey = (hash: string) => hash.match(/^#\/shared\/([0-9a-f-]{36})$/)?.[1];

/** The shared board that a visitor wants to add. It waits here until they are signed in. */

const KEY = "stint-shared-board";

export const keepShared = (key: string) => sessionStorage.setItem(KEY, key);

export function takeShared() {
  const key = sessionStorage.getItem(KEY);
  sessionStorage.removeItem(KEY);
  return key;
}
