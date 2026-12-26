import { describe, expect, it } from "vitest";
import { memorySchema, wallPresentationSchema } from "@/domain/memory";
import { InMemoryMemoryStore, MemoryPermissionError, MemoryRepository, MemoryValidationError, type MemoryImageStorage, type MemoryImageUrlSigner } from "@/server/memory-repository";
import { WALL_TEMPLATES } from "@/server/wall-arrangement";

const userA = "alice";
const userB = "bob";
async function repository() { return new MemoryRepository(new InMemoryMemoryStore()); }
async function memory(repo: MemoryRepository, title = "A quiet morning") { return repo.createMemory({ title, reflection: "The light was soft and I noticed it.", category: "gratitude", visibility: "private", wallId: "personal" }, userA); }

describe("MemoryRepository", () => {
  it("normalizes decoration layers saved by the previous catalog", () => {
    const presentation = wallPresentationSchema.parse({
      wallId: "personal",
      userId: userA,
      revision: 1,
      backgroundPreset: "linen",
      decorationLayers: ["dust-motes", "falling-petals"],
    });
    expect(presentation.decorationLayers).toEqual(["photo-collage", "autumn"]);
  });

  it("applies published templates deterministically and preserves size and image metadata", async () => {
    const repo = await repository(); const first = await memory(repo, "First"); const second = await memory(repo, "Second");
    await repo.updateCardPlacement({ memoryId: first.id, sizePreset: "large" }, userA);
    const applied = await repo.applyWallTemplate({ templateId: "three-lanes" }, userA);
    expect(applied.memories.map((item) => item.id)).toEqual([second.id, first.id]);
    expect(applied.memories[1].placements.personal.sizePreset).toBe("large");
    expect(applied.revision).toBe(1);
  });

  it("rejects stale template applications and supports one-step undo", async () => {
    const repo = await repository(); const item = await memory(repo);
    const applied = await repo.applyWallTemplate({ templateId: "desk-grid", expectedRevision: 0 }, userA);
    await expect(repo.applyWallTemplate({ templateId: "three-lanes", expectedRevision: 0 }, userA)).rejects.toThrow("changed elsewhere");
    const undone = await repo.undoTemplateApplication("personal", userA, applied.revision);
    expect(undone.revision).toBe(2);
    await expect(repo.undoTemplateApplication("personal", userA, undone.revision)).rejects.toThrow("no template application");
    expect((await repo.getMemory(item.id, userA)).placements.personal.freeform).toEqual({ x: 7, y: 8 });
  });


  it("creates complete memories with both placement coordinate sets", async () => {
    const repo = await repository(); const result = await memory(repo);
    expect(result.authorId).toBe(userA); expect(result.visibility).toBe("private");
    expect(result.placements.personal.freeform).toEqual(expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));
    expect(result.placements.personal.snapped).toEqual(expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }));
    expect(result.createdAt).toBe(result.updatedAt);
  });

  it("places a new user's first memory independently of other users' memories", async () => {
    const repo = await repository();
    for (let index = 0; index < 16; index += 1) await memory(repo, `Memory ${index + 1}`);
    const first = await repo.createMemory({ title: "First", reflection: "My first one", category: "growth", visibility: "private", wallId: "personal" }, userB);
    expect(first.placements.personal.snapped).toEqual({ x: 8, y: 8 });
  });

  it("saves a 17th memory on a wall without covering the first one exactly", async () => {
    const repo = await repository();
    const first = await memory(repo, "Memory 1");
    for (let index = 1; index < 16; index += 1) await memory(repo, `Memory ${index + 1}`);
    const seventeenth = await memory(repo, "Memory 17");
    expect(await repo.listMemoriesForUser(userA)).toHaveLength(17);
    expect(seventeenth.placements.personal.snapped).not.toEqual(first.placements.personal.snapped);
  });

  it("keeps new cards within the original grid on a very full wall", async () => {
    const repo = await repository();
    for (let index = 0; index < 80; index += 1) {
      const { x, y } = (await memory(repo, `Memory ${index + 1}`)).placements.personal.snapped;
      expect(Math.max(x, y)).toBeLessThanOrEqual(80);
    }
  });

  it.each([0, 1, 8, 12, 30, 60])("applies every template to a wall of %i memories", async (count) => {
    const repo = await repository();
    for (let index = 0; index < count; index += 1) await memory(repo, `Memory ${index + 1}`);
    for (const template of await repo.listWallTemplates()) {
      const applied = await repo.applyWallTemplate({ templateId: template.id }, userA);
      const positions = applied.memories.map((item) => item.placements.personal.snapped);
      expect(positions).toHaveLength(count);
      expect(Math.max(0, ...positions.map(({ y }) => y))).toBeLessThanOrEqual(80);
      expect(new Set(positions.map(({ x, y }) => `${x}:${y}`)).size).toBe(count);
    }
  });

  it("undoes only the arrangement, keeping edits made since applying", async () => {
    const repo = await repository();
    const item = await repo.createMemory({ title: "Before", reflection: "Old words", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    const applied = await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
    await repo.updateMemory(item.id, { title: "After", visibility: "private" }, userA);
    const undone = await repo.undoTemplateApplication("personal", userA, applied.revision);
    expect(undone.memories[0]).toMatchObject({ title: "After", visibility: "private", placements: item.placements });
    expect(await repo.getMemory(item.id, userA)).toMatchObject({ title: "After", visibility: "private", placements: item.placements });
  });

  it("keeps the undo snapshot small enough to store when reflections are long", async () => {
    const store = new InMemoryMemoryStore();
    const repo = new MemoryRepository(store);
    for (let index = 0; index < 60; index += 1) {
      await repo.createMemory({ title: "Long", reflection: "x".repeat(5000), category: "growth", visibility: "private", wallId: "personal" }, userA);
    }
    await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
    // One Azure Table string property holds about 32,000 characters.
    expect(JSON.stringify(await store.getWallPresentation(userA, "personal")).length).toBeLessThan(32_000);
  });

  it("can undo from a snapshot saved with whole memories", async () => {
    const store = new InMemoryMemoryStore();
    const repo = new MemoryRepository(store);
    const item = await memory(repo, "Old snapshot");
    await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
    await store.setWallPresentation(wallPresentationSchema.parse({
      wallId: "personal", userId: userA, revision: 1, backgroundPreset: "linen",
      undo: { memories: [item], backgroundPreset: "neutral-texture" },
    }));
    await repo.undoTemplateApplication("personal", userA, 1);
    expect((await repo.getMemory(item.id, userA)).placements).toEqual(item.placements);
  });

  it("applies the latest version of a template while keeping earlier ones listed", async () => {
    const repo = await repository();
    const published = WALL_TEMPLATES.find((template) => template.id === "desk-grid")!;
    WALL_TEMPLATES.push({ ...published, version: 2 });
    try {
      const applied = await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
      expect(applied.template.version).toBe(2);
      const versions = (await repo.listWallTemplates()).filter((template) => template.id === "desk-grid").map((template) => template.version);
      expect(versions).toEqual([1, 2]);
    } finally {
      WALL_TEMPLATES.pop();
    }
  });

  it.each([
    ["balloon-party", [{ x: 3, y: 18 }, { x: 27, y: 14 }]],
    ["rocket-night", [{ x: 3, y: 47 }, { x: 4, y: 14 }]],
  ])("applies %s with small cards, and undo restores their sizes", async (templateId, slots) => {
    const repo = await repository();
    const first = await memory(repo, "First");
    await repo.updateCardPlacement({ memoryId: first.id, sizePreset: "large" }, userA);
    const second = await memory(repo, "Second");
    const applied = await repo.applyWallTemplate({ templateId }, userA);
    expect(applied.memories.map((item) => item.placements.personal.snapped)).toEqual(slots);
    expect(applied.memories.map((item) => item.placements.personal.sizePreset)).toEqual(["small", "small"]);
    expect(applied.memories.map((item) => item.id)).toContain(second.id);
    await repo.undoTemplateApplication("personal", userA, applied.revision);
    expect((await repo.getMemory(first.id, userA)).placements.personal.sizePreset).toBe("large");
  });

  it("lists by owner, category, and created date", async () => {
    const repo = await repository(); await memory(repo, "First");
    const other = await repo.createMemory({ title: "Other", reflection: "Not mine", category: "growth", visibility: "private", wallId: "personal" }, userB);
    const allMine = await repo.listMemoriesForUser(userA); expect(allMine).toHaveLength(1); expect(allMine[0].id).not.toBe(other.id);
    expect((await repo.listMemoriesForUser(userA, { category: "growth" })).length).toBe(0);
    const from = new Date(Date.now() - 1000).toISOString(); expect((await repo.listMemoriesForUser(userA, { from })).length).toBe(1);
  });

  it("updates and deletes only the requested owned memory", async () => {
    const repo = await repository(); const first = await memory(repo, "Original"); const second = await memory(repo, "Keep me");
    const updated = await repo.updateMemory(first.id, { title: "Rewritten", category: "growth" }, userA);
    expect(updated.title).toBe("Rewritten"); expect(updated.category).toBe("growth"); expect(updated.updatedAt).not.toBe(first.updatedAt);
    await repo.deleteMemory(first.id, userA); expect((await repo.listMemoriesForUser(userA)).map((item) => item.id)).toEqual([second.id]);
  });

  it("enforces ownership on every single-memory read and write", async () => {
    const repo = await repository(); const item = await memory(repo);
    await expect(repo.getMemory(item.id, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    await expect(repo.updateMemory(item.id, { title: "Nope" }, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    await expect(repo.updateCardPlacement({ memoryId: item.id, coordinates: { x: 50, y: 50 } }, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    await expect(repo.deleteMemory(item.id, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    expect((await repo.getMemory(item.id, userA)).title).toBe("A quiet morning");
  });

  it("returns no reaction for a readable private memory", async () => {
    const repo = await repository(); const item = await memory(repo);
    await expect(repo.hasReaction(item.id, userA)).resolves.toBe(false);
  });

  it("keeps freeform and snapped placement histories independent across toggles", async () => {
    const repo = await repository(); const item = await memory(repo);
    await repo.updateCardPlacement({ memoryId: item.id, coordinates: { x: 51, y: 42 } }, userA);
    await repo.updateCardPlacement({ memoryId: item.id, snapToGrid: true }, userA);
    await repo.updateCardPlacement({ memoryId: item.id, coordinates: { x: 80, y: 72 } }, userA);
    let current = await repo.getMemory(item.id, userA);
    expect(current.placements.personal.freeform).toEqual({ x: 51, y: 42 });
    expect(current.placements.personal.snapped).toEqual({ x: 80, y: 72 });
    expect(await repo.getWallPreference("personal", userA)).toBe(true);
    await repo.updateCardPlacement({ memoryId: item.id, snapToGrid: false }, userA);
    current = await repo.getMemory(item.id, userA); expect(current.placements.personal.freeform).toEqual({ x: 51, y: 42 });
    await repo.updateCardPlacement({ memoryId: item.id, snapToGrid: true }, userA);
    current = await repo.getMemory(item.id, userA); expect(current.placements.personal.snapped).toEqual({ x: 80, y: 72 });
  });

  it("changes the wall preference without rewriting a memory", async () => {
    const repo = await repository(); const item = await memory(repo);
    await repo.updateCardPlacement({ memoryId: item.id, snapToGrid: true }, userA);
    const unchanged = await repo.getMemory(item.id, userA);
    expect(unchanged.updatedAt).toBe(item.updatedAt);
    expect(await repo.getWallPreference("personal", userA)).toBe(true);
  });

  it("persists independent card size presets", async () => {
    const repo = await repository(); const item = await memory(repo);
    const result = await repo.updateCardPlacement({ memoryId: item.id, sizePreset: "large" }, userA);
    expect(result.memory.placements.personal.sizePreset).toBe("large");
    expect((await repo.getMemory(item.id, userA)).placements.personal.sizePreset).toBe("large");
  });

  it("validates unsafe input at the repository boundary", async () => {
    const repo = await repository();
    await expect(repo.createMemory({ title: "", reflection: "x", category: "gratitude", visibility: "private", wallId: "personal" }, userA)).rejects.toThrow("title");
    await expect(repo.createMemory({ title: "x", reflection: "x", category: "not-real" as "gratitude", visibility: "private", wallId: "personal" }, userA)).rejects.toThrow();
  });

  it("shares only with communities where the owner has sharing permission", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    const item = await memory(repo);

    const shared = await repo.updateMemory(item.id, { visibility: "selected-community", communityIds: ["community-a"] }, userA);
    expect(shared.visibility).toBe("selected-community");
    expect(await repo.getMemory(item.id, userA)).toEqual(expect.objectContaining({ visibility: "selected-community" }));
    expect(await repo.listMemoriesForUser(userB, { ownership: "shared" })).toEqual([]);
    await expect(repo.updateMemory(item.id, { communityIds: ["community-b"] }, userA)).rejects.toBeInstanceOf(MemoryPermissionError);

    await expect(repo.getMemory(item.id, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    store.grantCommunityMembership(userB, "community-a", "A circle");
    expect((await repo.listMemoriesForUser(userB, { ownership: "shared" }))[0].id).toBe(item.id);
  });

  it("moves a shared memory back to private and removes it from community listings", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    store.grantCommunityMembership(userB, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    const item = await repo.createMemory({ title: "Shared", reflection: "A useful moment", category: "growth", visibility: "selected-community", communityIds: ["community-a"], wallId: "personal" }, userA);

    await repo.updateMemory(item.id, { visibility: "private" }, userA);
    expect(await repo.listCommunityMemoriesForUser(userB)).toEqual([]);
    await expect(repo.getMemory(item.id, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
  });

  it("supports authorized comments, owner moderation, and reports", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    store.grantCommunityMembership(userB, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    const item = await repo.createMemory({ title: "Shared", reflection: "A useful moment", category: "growth", visibility: "selected-community", communityIds: ["community-a"], wallId: "personal" }, userA);

    const comment = await repo.createComment({ memoryId: item.id, body: "Thank you for sharing this." }, userB);
    expect((await repo.listComments(item.id, userB)).map((entry) => entry.body)).toEqual(["Thank you for sharing this."]);
    await expect(repo.deleteComment(comment.id, userA)).rejects.toBeInstanceOf(MemoryPermissionError);
    await repo.moderateComment(comment.id, userA);
    expect(await repo.listComments(item.id, userB)).toEqual([]);
    const report = await repo.createReport({ targetType: "memory", targetId: item.id, reason: "harmful" }, userB);
    expect(report.status).toBe("open");
    expect((await repo.listModerationQueue(userA))[0].id).toBe(report.id);
  });

  it("searches only authorized memories with partial case-insensitive matching", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    store.grantCommunityMembership(userB, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    await memory(repo, "Morning light");
    const shared = await repo.createMemory({ title: "A Shared Light", reflection: "A community moment", category: "growth", visibility: "selected-community", communityIds: ["community-a"], wallId: "personal" }, userA);
    await repo.createMemory({ title: "Private light", reflection: "Not for others", category: "growth", visibility: "private", wallId: "personal" }, userA);

    expect((await repo.searchMemoriesForUser("LIGHT", userB)).map((entry) => entry.id)).toEqual([shared.id]);
    expect((await repo.searchMemoriesForUser("LIGHT", userA)).map((entry) => entry.id)).toEqual(expect.arrayContaining([shared.id]));
    expect((await repo.searchMemoriesForUser("LIGHT", userA)).some((entry) => entry.title === "Private light")).toBe(true);
  });

  it("searches public discovery without exposing selected-community or private memories", async () => {
    const repo = await repository();
    const publicMemory = await repo.createMemory({ title: "Public light", reflection: "Open to everyone", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    await memory(repo, "Private light");
    const result = await repo.searchPublicMemoriesForUser("LIGHT", userB);
    expect(result.map((entry) => entry.id)).toEqual([publicMemory.id]);
  });

  it("validates image metadata and gates media reads by memory visibility", async () => {
    const store = new InMemoryMemoryStore();
    const repo = new MemoryRepository(store);
    const item = await memory(repo);

    const image = await repo.attachImage(item.id, { mediaType: "image/png", sizeBytes: 1024 }, userA);
    expect(await repo.getMemoryMedia(item.id, userA)).toEqual(image);
    await expect(repo.attachImage(item.id, { mediaType: "image/svg+xml", sizeBytes: 10 }, userA)).rejects.toThrow();
    await expect(repo.getMemoryMedia(item.id, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
  });

  it("returns SAS URLs for stored images at the server image-data boundary", async () => {
    const signer: MemoryImageUrlSigner = {
      sign: async (storageKey) => `https://storage.test/${storageKey}?sig=read`,
    };
    const repo = new MemoryRepository(new InMemoryMemoryStore(), signer);
    const item = await memory(repo);
    await repo.attachImage(item.id, { mediaType: "image/png", sizeBytes: 1024 }, userA);

    const result = await repo.getMemory(item.id, userA);

    expect(result.images?.[0].url).toMatch(/^https:\/\/storage\.test\/memory\/alice\/.+\?sig=read$/);
    expect((await repo.getMemoryMediaGallery(item.id, userA))[0].url).toMatch(/^https:\/\/storage\.test\/memory\/alice\/.+\?sig=read$/);
    expect(result.images?.[0].thumbnailUrl).toBeUndefined();
  });

  it("does not persist decorated image URLs while applying a template", async () => {
    const signer: MemoryImageUrlSigner = {
      sign: async (storageKey) => `https://storage.test/${storageKey}?sig=read`,
    };
    const store = new InMemoryMemoryStore();
    const repo = new MemoryRepository(store, signer);
    const item = await memory(repo);
    await repo.attachImage(item.id, { mediaType: "image/png", sizeBytes: 1024 }, userA);

    const applied = await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
    expect(applied.memories[0].images?.[0].url).toMatch(/^https:\/\/storage\.test\//);
    expect((await store.get(item.id))?.images?.[0]).not.toHaveProperty("url");
  });

  it("uploads image bytes before persisting image metadata", async () => {
    const uploads: Array<{ key: string; bytes: Uint8Array; mediaType: string }> = [];
    const storage: MemoryImageStorage = {
      upload: async (key, bytes, mediaType) => { uploads.push({ key, bytes, mediaType }); },
    };
    const store = new InMemoryMemoryStore();
    const repo = new MemoryRepository(store, undefined, storage);
    const item = await memory(repo);
    const bytes = new Uint8Array([1, 2, 3]);

    const image = await repo.attachImage(item.id, { mediaType: "image/png", sizeBytes: bytes.byteLength, bytes }, userA);

    expect(uploads).toEqual([{ key: image.storageKey, bytes, mediaType: "image/png" }]);
    expect((await repo.getMemory(item.id, userA)).images).toEqual([image]);
  });

  it("supports public discovery while keeping narrower memories out of it", async () => {
    const repo = await repository();
    const privateMemory = await memory(repo, "Private note");
    const shared = await repo.createMemory({ title: "Community note", reflection: "For a circle", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    expect((await repo.listPublicMemoriesForUser(userB)).map((item) => item.id)).toEqual([shared.id]);
    expect((await repo.listPublicMemoriesForUser(userA)).map((item) => item.id)).toEqual([shared.id]);

    await expect(repo.updateMemory(shared.id, { visibility: "selected-community" }, userA)).rejects.toBeInstanceOf(MemoryValidationError);
    await repo.updateMemory(shared.id, { visibility: "private" }, userA);
    expect(await repo.listPublicMemoriesForUser(userB)).toEqual([]);
    expect((await repo.getMemory(privateMemory.id, userA)).visibility).toBe("private");
  });

  it("allows public visibility without a community and transitions back with authorization", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    const item = await repo.createMemory({ title: "Open note", reflection: "A public reflection", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    expect(item.communityIds).toEqual([]);
    const selected = await repo.updateMemory(item.id, { visibility: "selected-community", communityIds: ["community-a"] }, userA);
    expect(selected.visibility).toBe("selected-community");
    expect(selected.communityIds).toEqual(["community-a"]);
    await expect(repo.updateMemory(item.id, { visibility: "selected-community", communityIds: ["other"] }, userA)).rejects.toBeInstanceOf(MemoryPermissionError);
  });

  it("makes reactions idempotent per user and removes only that user's reaction", async () => {
    const repo = await repository();
    const item = await repo.createMemory({ title: "Open note", reflection: "A public reflection", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    const first = await repo.createReaction({ memoryId: item.id }, userB);
    const duplicate = await repo.createReaction({ memoryId: item.id }, userB);
    expect(duplicate).toEqual(first);
    expect(await repo.hasReaction(item.id, userB)).toBe(true);
    expect(await repo.hasReaction(item.id, userA)).toBe(false);
    await repo.removeReaction(item.id, userB);
    expect(await repo.hasReaction(item.id, userB)).toBe(false);
  });

  it("allows reactions and reports on public memories but never on private memories", async () => {
    const repo = await repository();
    const publicMemory = await repo.createMemory({ title: "Open note", reflection: "A public reflection", category: "growth", visibility: "public-discovery", wallId: "personal" }, userA);
    const reaction = await repo.createReaction({ memoryId: publicMemory.id }, userB);
    expect(reaction.memoryId).toBe(publicMemory.id);
    const report = await repo.createReport({ targetType: "memory", targetId: publicMemory.id, reason: "other" }, userB);
    expect(report.targetId).toBe(publicMemory.id);
    const privateMemory = await memory(repo, "Private note");
    await expect(repo.createReaction({ memoryId: privateMemory.id }, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
    await expect(repo.createReport({ targetType: "memory", targetId: privateMemory.id, reason: "privacy" }, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
  });

  it("does not let a non-member react to a selected-community memory", async () => {
    const store = new InMemoryMemoryStore();
    store.grantCommunityMembership(userA, "community-a", "A circle");
    const repo = new MemoryRepository(store);
    const shared = await repo.createMemory({ title: "Circle note", reflection: "For members", category: "growth", visibility: "selected-community", communityIds: ["community-a"], wallId: "personal" }, userA);
    await expect(repo.createReaction({ memoryId: shared.id }, userB)).rejects.toBeInstanceOf(MemoryPermissionError);
  });


  it("keeps an ordered gallery, promotes the next image, and reads legacy image rows", async () => {
    const repo = await repository(); const item = await memory(repo);
    const first = await repo.attachImage(item.id, { mediaType: "image/png", sizeBytes: 100 }, userA);
    const second = await repo.attachImage(item.id, { mediaType: "image/jpeg", sizeBytes: 200 }, userA);
    expect((await repo.getMemory(item.id, userA)).images?.map((image) => image.id)).toEqual([first.id, second.id]);
    await repo.removeImage(item.id, first.id, userA);
    expect((await repo.getMemoryMedia(item.id, userA))?.id).toBe(second.id);
    const legacy = memorySchema.parse({ ...item, images: undefined, image: first });
    expect(legacy.images?.map((image) => image.id)).toEqual([first.id]);
  });

  it("allows authorized owners to comment, pages oldest first, rate limits, and soft deletes", async () => {
    const repo = await repository(); const item = await memory(repo);
    const created = [];
    for (let index = 0; index < 5; index += 1) created.push(await repo.createComment({ memoryId: item.id, body: `Comment ${index}` }, userA));
    await expect(repo.createComment({ memoryId: item.id, body: "Too soon" }, userA)).rejects.toThrow("wait");
    expect((await repo.listComments(item.id, userA, { offset: 0, limit: 2 })).map((comment) => comment.body)).toEqual(["Comment 0", "Comment 1"]);
    await repo.deleteComment(created[0].id, userA);
    expect((await repo.listComments(item.id, userA)).map((comment) => comment.body)).not.toContain("Comment 0");
  });

  it("persists template background and identity, including an empty wall", async () => {
    const repo = await repository();
    const applied = await repo.applyWallTemplate({ templateId: "not-a-template" }, userA).catch(() => null);
    expect(applied).toBeNull();
    const result = await repo.applyWallTemplate({ templateId: "scattered-notes" }, userA);
    const presentation = await repo.getWallPresentation("personal", userA);
    expect(presentation.templateId).toBe("scattered-notes"); expect(presentation.backgroundPreset).toBe("sage-paper"); expect(result.memories).toEqual([]);
  });

  it("returns the template visual treatment with an application", async () => {
    const repo = await repository();
    const result = await repo.applyWallTemplate({ templateId: "scattered-notes" }, userA);
    expect(result.template.visualTreatment).toEqual({
      scene: "paper-drift",
      motion: "drift",
      intensity: 0.35,
    });
  });

  it("does not resurrect a memory deleted after template application", async () => {
    const repo = await repository();
    const item = await memory(repo, "To let go");
    const applied = await repo.applyWallTemplate({ templateId: "desk-grid" }, userA);
    await repo.deleteMemory(item.id, userA);
    await repo.undoTemplateApplication("personal", userA, applied.revision);
    await expect(repo.getMemory(item.id, userA)).rejects.toThrow("not found");
  });
});
