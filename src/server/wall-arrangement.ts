import {
  decorationLayersSchema,
  latestTemplates,
  memorySchema,
  type Coordinate,
  type DecorationLayer,
  type Memory,
  type WallBackgroundPreset,
  type WallPresentation,
  type WallTemplate,
} from "@/domain/memory";
import { MemoryNotFoundError, MemoryValidationError } from "@/server/memory-repository-errors";

/** Append a higher version to change a published template. Editing or removing an entry changes walls that applied it. */
export const WALL_TEMPLATES: WallTemplate[] = [
  { id: "desk-grid", name: "Desk Grid", description: "A measured arrangement for a clear working wall.", previewAsset: "/templates/template-1.png", backgroundPreset: "linen", visualTreatment: { scene: "warm-cabinet", motion: "breathe", intensity: 0.2 }, version: 1, published: true, slots: Array.from({ length: 6 }, (_, index) => ({ x: 10 + (index % 3) * 34, y: 12 + Math.floor(index / 3) * 42, rotation: (index % 2 ? 1 : -1) * 1.2, lane: (index < 3 ? "now" : "next") as "now" | "next" })) },
  { id: "scattered-notes", name: "Scattered Notes", description: "A relaxed, overlapping composition for reflective browsing.", previewAsset: "/templates/template-2.png", backgroundPreset: "sage-paper", visualTreatment: { scene: "paper-drift", motion: "drift", intensity: 0.35 }, version: 1, published: true, slots: Array.from({ length: 5 }, (_, index) => ({ x: 12 + (index * 21) % 70, y: 12 + (index * 31) % 68, rotation: (index % 3 - 1) * 2, lane: (index < 2 ? "now" : index < 4 ? "next" : "later") as "now" | "next" | "later" })) },
  { id: "three-lanes", name: "Three Lanes", description: "A simple Now, Next, and Later rhythm.", previewAsset: "/templates/template-3.png", backgroundPreset: "clay-paper", visualTreatment: { scene: "soft-constellation", motion: "float", intensity: 0.25 }, version: 1, published: true, slots: ["now", "next", "later"].map((lane, index) => ({ x: 16 + index * 34, y: 18, lane: lane as "now" | "next" | "later" })) },
  { id: "quiet-corners", name: "Quiet Corners", description: "Room to let each reflection breathe.", previewAsset: "/templates/template-4.png", backgroundPreset: "blueprint-paper", visualTreatment: { scene: "botanical-light", motion: "breathe", intensity: 0.15 }, version: 1, published: true, slots: [{ x: 12, y: 14, lane: "now" }, { x: 62, y: 16, lane: "next" }, { x: 24, y: 62, lane: "next" }, { x: 74, y: 64, lane: "later" }] },
  { id: "archive-shelf", name: "Archive Shelf", description: "A dependable row-by-row archive composition.", previewAsset: "/templates/template-5.png", backgroundPreset: "linen", visualTreatment: { scene: "blueprint-glow", motion: "still", intensity: 0 }, version: 1, published: true, slots: Array.from({ length: 8 }, (_, index) => ({ x: 8 + (index % 4) * 28, y: 15 + Math.floor(index / 4) * 52, lane: (index < 4 ? "now" : "later") as "now" | "later" })) },
  // The scene draws its own sky, so the stored background preset is an existing one that older releases accept.
  { id: "balloon-party", name: "Balloon Party", description: "Every memory floats on its own balloon.", previewAsset: "/templates/template-1.png", backgroundPreset: "clay-paper", visualTreatment: { scene: "balloon-sky", motion: "float", intensity: 0.3 }, version: 1, published: true, mood: "playful", fastener: "balloon", arrival: "float-up", cardSize: "small", slots: [
    { x: 3, y: 18, rotation: -2, lane: "now" }, { x: 27, y: 14, rotation: 1.5, lane: "now" }, { x: 51, y: 19, rotation: -1, lane: "now" }, { x: 76, y: 15, rotation: 2, lane: "now" },
    { x: 3, y: 55, rotation: 1.5, lane: "next" }, { x: 27, y: 52, rotation: -1.5, lane: "next" }, { x: 51, y: 56, rotation: 2, lane: "next" }, { x: 76, y: 53, rotation: -2, lane: "next" },
    // A second layer sits low and between columns, so the titles underneath stay readable.
    { x: 15, y: 72, rotation: -1, lane: "later" }, { x: 39, y: 74, rotation: 1, lane: "later" }, { x: 63, y: 72, rotation: -1.5, lane: "later" }, { x: 80, y: 74, rotation: 1.5, lane: "later" },
  ] },
  { id: "rocket-night", name: "Rocket Night", description: "Star magnets hold every memory under a sleepy moon.", previewAsset: "/templates/template-4.png", backgroundPreset: "blueprint-paper", visualTreatment: { scene: "night-sky", motion: "still", intensity: 0.2 }, version: 1, published: true, mood: "playful", fastener: "star-magnet", arrival: "rocket", cardSize: "small", slots: [
    { x: 3, y: 47, rotation: -1.5, lane: "now" }, { x: 4, y: 14, rotation: 1, lane: "now" }, { x: 28, y: 17, rotation: -1, lane: "now" }, { x: 52, y: 14, rotation: 1.5, lane: "now" },
    { x: 76, y: 18, rotation: -1, lane: "next" }, { x: 27, y: 55, rotation: 1.5, lane: "next" }, { x: 52, y: 53, rotation: -1.5, lane: "next" }, { x: 77, y: 56, rotation: 1, lane: "next" },
    { x: 15, y: 72, rotation: -1, lane: "later" }, { x: 39, y: 74, rotation: 1, lane: "later" }, { x: 63, y: 72, rotation: -1.5, lane: "later" }, { x: 80, y: 74, rotation: 1.5, lane: "later" },
  ] },
];

type ArrangementContext = {
  listVisibleMemories(userId: string, wallId: string): Promise<Memory[]>;
  saveMemory(memory: Memory): Promise<void>;
  decorateMemory(memory: Memory): Promise<Memory>;
  defaultCoordinates(index: number): { freeform: Coordinate; snapped: Coordinate; rotation: number; sizePreset?: "small" | "default" | "large" };
  getPresentation(userId: string, wallId: string): Promise<WallPresentation | null>;
  savePresentation(presentation: WallPresentation): Promise<void>;
};

function copy<T>(value: T): T { return structuredClone(value); }

/** Drops the signed image URLs that decoration adds, which the stored schema rejects. */
function toStored(memory: Memory): Memory {
  return memorySchema.parse({
    ...memory,
    images: memory.images?.map(({ url: _url, thumbnailUrl: _thumbnailUrl, ...image }) => image),
  });
}

/** Four columns by four rows. A full grid starts again, nudged inward so a card does not cover an earlier one exactly. */
export function gridPosition(index: number, top: number, step: number): Coordinate {
  const nudge = (Math.floor(index / 16) % 4) * 2;
  return { x: 8 + (index % 4) * step - nudge, y: top + (Math.floor(index / 4) % 4) * step - nudge };
}

export class WallArrangement {
  private readonly fallbackPresentations = new Map<string, WallPresentation>();

  constructor(private readonly context: ArrangementContext) {}

  listTemplates(): WallTemplate[] { return copy(WALL_TEMPLATES); }

  async getPresentation(wallId: string, userId: string): Promise<WallPresentation> {
    const key = `${userId}:${wallId}`;
    const stored = await this.context.getPresentation(userId, wallId);
    return copy(stored ?? this.fallbackPresentations.get(key) ?? {
      userId,
      wallId,
      revision: 0,
      backgroundPreset: "neutral-texture",
      decorationLayers: [],
    });
  }

  /** Decoration Layers are a live, user-controlled toggle: no revision bump, no undo, last write wins. */
  async setDecorationLayers(wallId: string, userId: string, decorationLayers: DecorationLayer[]): Promise<WallPresentation> {
    const key = `${userId}:${wallId}`;
    const current = await this.getPresentation(wallId, userId);
    const next: WallPresentation = { ...current, decorationLayers: decorationLayersSchema.parse(decorationLayers) };
    this.fallbackPresentations.set(key, copy(next));
    await this.context.savePresentation(next);
    return copy(next);
  }

  async apply(input: { wallId?: string; templateId: string; memoryIds?: string[]; expectedRevision?: number }, userId: string) {
    const wallId = input.wallId ?? "personal";
    const template = latestTemplates(WALL_TEMPLATES).find((item) => item.id === input.templateId);
    if (!template) throw new MemoryNotFoundError("Wall template not found");
    const previous = await this.getPresentation(wallId, userId);
    const key = `${userId}:${wallId}`;
    if (input.expectedRevision !== undefined && input.expectedRevision !== previous.revision) {
      throw new MemoryValidationError("This wall changed elsewhere. Refresh before applying a template.");
    }
    const visible = await this.context.listVisibleMemories(userId, wallId);
    const selected = input.memoryIds ? visible.filter((memory) => input.memoryIds!.includes(memory.id)) : visible;
    const selectedForPersistence = selected.map(toStored);
    const arranged = selectedForPersistence.map((memory, index) => {
      const hasSlot = index < template.slots.length;
      const slot = template.slots[index % template.slots.length];
      const overflowIndex = Math.max(0, index - template.slots.length);
      const coordinates = hasSlot ? { x: slot.x, y: slot.y } : gridPosition(overflowIndex, 10, 22);
      const placement = memory.placements[wallId] ?? this.context.defaultCoordinates(index);
      const sizePreset = template.cardSize ?? placement.sizePreset;
      return memorySchema.parse({
        ...memory,
        placements: {
          ...memory.placements,
          [wallId]: {
            ...placement,
            ...(sizePreset ? { sizePreset } : {}),
            freeform: coordinates,
            snapped: coordinates,
            rotation: hasSlot ? slot.rotation ?? placement.rotation : 0,
          },
        },
      });
    });
    for (const memory of arranged) await this.context.saveMemory(memory);
    const presentation: WallPresentation = {
      userId,
      wallId,
      revision: previous.revision + 1,
      backgroundPreset: template.backgroundPreset,
      templateId: template.id,
      templateVersion: template.version,
      decorationLayers: previous.decorationLayers,
      undo: {
        placements: Object.fromEntries(selectedForPersistence.map((memory) => [memory.id, copy(memory.placements[wallId])])),
        memories: [],
        backgroundPreset: previous.backgroundPreset,
        templateId: previous.templateId,
        templateVersion: previous.templateVersion,
      },
    };
    this.fallbackPresentations.set(key, copy(presentation));
    await this.context.savePresentation(presentation);
    return {
      memories: await Promise.all(arranged.map((memory) => this.context.decorateMemory(memory))),
      revision: presentation.revision,
      template: copy(template),
      backgroundPreset: presentation.backgroundPreset,
    };
  }

  async undo(wallId: string, userId: string, expectedRevision?: number) {
    const key = `${userId}:${wallId}`;
    const current = await this.getPresentation(wallId, userId);
    if (expectedRevision !== undefined && expectedRevision !== current.revision) {
      throw new MemoryValidationError("This wall changed elsewhere. Refresh before undoing.");
    }
    if (current.revision < 1 || !current.undo) throw new MemoryNotFoundError("There is no template application to undo.");
    const { placements } = current.undo;
    const memoriesToRestore = (await this.context.listVisibleMemories(userId, wallId))
      .filter((memory) => placements[memory.id])
      .map((memory) => toStored({ ...memory, placements: { ...memory.placements, [wallId]: placements[memory.id] } }));
    for (const memory of memoriesToRestore) await this.context.saveMemory(memory);
    const restored: WallPresentation = {
      userId,
      wallId,
      revision: current.revision + 1,
      backgroundPreset: current.undo.backgroundPreset,
      templateId: current.undo.templateId,
      templateVersion: current.undo.templateVersion,
      decorationLayers: current.decorationLayers,
    };
    this.fallbackPresentations.set(key, copy(restored));
    await this.context.savePresentation(restored);
    return {
      memories: await Promise.all(memoriesToRestore.map((memory) => this.context.decorateMemory(memory))),
      revision: restored.revision,
      backgroundPreset: restored.backgroundPreset,
      templateId: restored.templateId,
      templateVersion: restored.templateVersion,
    };
  }

  async clearUndo(wallId: string, userId: string): Promise<void> {
    const key = `${userId}:${wallId}`;
    const presentation = await this.getPresentation(wallId, userId);
    if (presentation.undo) {
      const retained = { ...presentation };
      delete retained.undo;
      this.fallbackPresentations.set(key, copy(retained));
      await this.context.savePresentation(retained);
    }
  }
}
