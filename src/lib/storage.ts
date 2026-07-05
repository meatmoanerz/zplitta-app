import type { Membership } from "./types";

const KEY = "zplitta:memberships";

export function getMemberships(): Membership[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as Membership[];
  } catch {
    return [];
  }
}

export function saveMembership(m: Membership): void {
  const list = getMemberships().filter((x) => x.groupId !== m.groupId);
  list.unshift(m);
  window.localStorage.setItem(KEY, JSON.stringify(list));
}

export function removeMembership(groupId: string): void {
  const list = getMemberships().filter((x) => x.groupId !== groupId);
  window.localStorage.setItem(KEY, JSON.stringify(list));
}

export function getMembership(groupId: string): Membership | undefined {
  return getMemberships().find((x) => x.groupId === groupId);
}
