export type OwnershipFilter = "all" | "mine" | "shared";

export function matchesOwnership(authorId: string, ownerId: string, filter: OwnershipFilter): boolean {
  if (filter === "all") return true;
  return filter === "mine" ? authorId === ownerId : authorId !== ownerId;
}
