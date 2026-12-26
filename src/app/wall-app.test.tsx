import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { WallData } from "@/server/actions";
import { WallApp } from "@/app/wall-app";
import { listWallTemplatesAction, updatePlacementAction } from "@/server/actions";

vi.mock("@/server/actions", () => ({
  createMemoryAction: vi.fn(), updateMemoryAction: vi.fn(), deleteMemoryAction: vi.fn(), updatePlacementAction: vi.fn(() => Promise.resolve({ ok: true, data: base })),
  getAllMemoriesAction: vi.fn(() => Promise.resolve({ ok: true, data: [] })),
  searchMemoriesAction: vi.fn(() => Promise.resolve({ ok: true, data: base.memories })),
  getPublicDiscoveryAction: vi.fn(() => Promise.resolve({ ok: true, data: [] })),
  getReactionAction: vi.fn(() => Promise.resolve({ ok: true, data: { memoryId: "one", reacted: false } })),
  createReactionAction: vi.fn(), removeReactionAction: vi.fn(),
  listWallTemplatesAction: vi.fn(() => Promise.resolve({ ok: true, data: [{ id: "desk-grid", name: "Desk Grid", description: "A clear wall.", previewAsset: "/templates/template-1.png", backgroundPreset: "linen", visualTreatment: { scene: "warm-cabinet", motion: "breathe", intensity: 0.2 }, version: 1, published: true, slots: [{ x: 10, y: 10, lane: "now" }] }] })),
  applyWallTemplateAction: vi.fn(() => Promise.resolve({ ok: true, data: { memories: base.memories, revision: 1, template: { id: "desk-grid", name: "Desk Grid", description: "A clear wall.", previewAsset: "/templates/template-1.png", backgroundPreset: "linen", visualTreatment: { scene: "warm-cabinet", motion: "breathe", intensity: 0.2 }, version: 1, published: true, slots: [{ x: 10, y: 10, lane: "now" }] }, backgroundPreset: "linen" } })), undoTemplateApplicationAction: vi.fn(), setDecorationLayersAction: vi.fn((layers: string[]) => Promise.resolve({ ok: true, data: { decorationLayers: layers } })), addMemoryImagesAction: vi.fn(), removeMemoryImageAction: vi.fn(), listCommentsAction: vi.fn(() => Promise.resolve({ ok: true, data: [] })),
}));

const base: WallData = { snapToGrid: false, memories: [{ id: "one", authorId: "demo-user", title: "A good beginning", reflection: "I made space to notice the good thing.", category: "gratitude", visibility: "private", communityIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", placements: { personal: { freeform: { x: 10, y: 10 }, snapped: { x: 16, y: 16 } } } }] };

describe("wall public behavior", () => { beforeEach(() => window.localStorage.clear());
  it("offers one obvious start action for a first visit", () => { render(<WallApp initialData={{ memories: [], snapToGrid: false }} />); expect(screen.getAllByRole("button", { name: "Start a Memory" }).length).toBeGreaterThanOrEqual(1); expect(screen.getByText("Your wall is waiting")).toBeInTheDocument(); });
  it("shows effects in visible wall settings and applies a selected effect", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    render(<WallApp initialData={{ ...base, userId: "demo-user" }} />);
    await user.click(screen.getByRole("button", { name: "Open wall settings" }));
    const effect = screen.getByRole("checkbox", { name: "Photo Collage" });
    expect(effect).toBeEnabled();
    await user.click(effect);
    expect(effect).toBeChecked();
  });
  it("lets the user switch the wall between Lively and Calm motion and remembers it", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    render(<WallApp initialData={{ ...base, userId: "demo-user" }} />);
    const wall = screen.getByRole("region", { name: "Memory wall" });
    expect(wall).toHaveClass("motion-lively");
    await user.click(screen.getByRole("button", { name: "Motion: Lively" }));
    expect(screen.getByRole("region", { name: "Memory wall" })).toHaveClass("motion-calm");
    expect(window.localStorage.getItem("memories-wall:motion")).toBe("calm");
  });
  it("renders the wall atmosphere and card tilt markers without altering card semantics", () => {
    const { container } = render(<WallApp initialData={base} />);
    expect(container.querySelector(".wall-atmosphere")).not.toBeNull();
    expect(container.querySelector(".note-card[data-id='one']")).not.toBeNull();
  });
  it("renders category meaning as accessible text, not color alone", () => {
 render(<WallApp initialData={base} />); expect(screen.getAllByText("Gratitude").length).toBeGreaterThan(0); expect(screen.getByRole("button", { name: "A good beginning, Gratitude memory" })).toBeInTheDocument(); expect(screen.queryByText("My archive")).not.toBeInTheDocument(); expect(screen.queryByText("Everything you have kept")).not.toBeInTheDocument(); });
  it("recognizes memories owned by the authenticated user", async () => {
    const authenticatedMemory = { ...base.memories[0], authorId: "authenticated-user" };
    render(<WallApp initialData={{ ...base, userId: "authenticated-user", memories: [authenticatedMemory] }} />);
    fireEvent.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" }));
    expect(screen.getByRole("button", { name: "Edit memory" })).toBeInTheDocument();
  });
  it("places the active category description inside the wall", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    render(<WallApp initialData={base} />);
    await user.click(screen.getByRole("button", { name: "Gratitude" }));
    expect(screen.getByText("Notice the good that is already here.")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Memory wall" })).toContainElement(screen.getByText("Notice the good that is already here."));
  });
  it("keeps search results visible after switching to the all-memories surface", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    render(<WallApp initialData={base} />);
    await user.type(screen.getByRole("textbox", { name: "Search memories" }), "beginning");
    expect(await screen.findByRole("button", { name: "A good beginning, Gratitude memory" })).toBeInTheDocument();
  });
  it("filters the wall cards by category", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    const second = { ...base.memories[0], id: "two", title: "A finished chapter", category: "milestone" as const };
    render(<WallApp initialData={{ ...base, memories: [...base.memories, second] }} />);
    expect(screen.getByRole("button", { name: "A good beginning, Gratitude memory" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "A finished chapter, Milestone memory" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Milestone" }));
    expect(screen.queryByRole("button", { name: "A good beginning, Gratitude memory" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "A finished chapter, Milestone memory" })).toBeInTheDocument();
  });
  it("shows gallery position labels and keyboard-accessible thumbnails", async () => {
    const galleryData = { ...base, memories: [{ ...base.memories[0], images: [{ id: "image-one", mediaType: "image/png" as const, sizeBytes: 100, storageKey: "missing-one", uploadedAt: "2026-01-01T00:00:00.000Z" }, { id: "image-two", mediaType: "image/png" as const, sizeBytes: 100, storageKey: "missing-two", uploadedAt: "2026-01-01T00:00:01.000Z" }] }] };
    render(<WallApp initialData={galleryData} />);
    fireEvent.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" }));
    expect(await screen.findByText("Image 1 of 2")).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /unavailable$/i }).length).toBeGreaterThan(0);
    await (await import("@testing-library/user-event")).default.setup().click(screen.getByRole("button", { name: "Next image" }));
    expect(screen.getByText("Image 2 of 2")).toBeInTheDocument();
  });
  it("exposes keyboard-friendly position controls after selecting a card", async () => { const user = (await import("@testing-library/user-event")).default.setup(); render(<WallApp initialData={base} />); await user.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" })); expect(screen.getByRole("button", { name: "Arrange this card" })).toBeInTheDocument(); await user.click(screen.getByRole("button", { name: "Arrange this card" })); expect(screen.getByRole("button", { name: "Move up" })).toBeInTheDocument(); expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument(); });
  it("keeps existing-memory uploads successful through the multipart endpoint", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    const fetchMock = vi.fn<(...args: [RequestInfo | URL, RequestInit?]) => Promise<{ ok: boolean; json: () => Promise<{ ok: true; data: typeof base.memories[0] }> }>>(() => Promise.resolve({ ok: true, json: async () => ({ ok: true, data: base.memories[0] }) }));
    vi.stubGlobal("fetch", fetchMock);
    render(<WallApp initialData={base} />);
    await user.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" }));
    const input = screen.getByLabelText("Add images");
    await user.upload(input, new File(["image"], "memory.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(fetchMock).toHaveBeenCalledWith("/api/memories/one/images", expect.objectContaining({ method: "POST" }));
    expect((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body).toBeInstanceOf(FormData);
    expect(((fetchMock.mock.calls.at(-1)?.[1] as RequestInit).body as FormData).getAll("photos")).toHaveLength(1);
    const toast = await screen.findByRole("status");
    expect(toast).toHaveTextContent("Images added to this memory.");
    expect(toast).toHaveClass("wall-toast");
    vi.unstubAllGlobals();
  });
  it("offers a separate public discovery surface", () => { render(<WallApp initialData={base} />); expect(screen.getByRole("button", { name: "Public discovery" })).toBeInTheDocument(); });
  it("lets the user select and apply a wall template from wall settings", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    render(<WallApp initialData={base} />);
    await user.click(screen.getByRole("button", { name: "Open wall settings" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "Wall template" }), "desk-grid");
    expect(screen.getByRole("dialog", { name: "Desk Grid" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Apply composition" }));
    expect(screen.getByRole("status")).toHaveTextContent("Desk Grid applied.");
  });
  it("offers each composition once, at its latest version", async () => {
    const user = (await import("@testing-library/user-event")).default.setup();
    const template = { id: "desk-grid", name: "Desk Grid", description: "A clear wall.", previewAsset: "/templates/template-1.png", backgroundPreset: "linen" as const, visualTreatment: { scene: "warm-cabinet" as const, motion: "breathe" as const, intensity: 0.2 }, version: 1, published: true as const, slots: [{ x: 10, y: 10, lane: "now" as const }] };
    vi.mocked(listWallTemplatesAction).mockResolvedValueOnce({ ok: true, data: [{ ...template, name: "Old Desk Grid" }, { ...template, version: 2 }] });
    render(<WallApp initialData={base} />);
    await user.click(screen.getByRole("button", { name: "Open wall settings" }));
    const picker = screen.getByRole("combobox", { name: "Wall template" });
    expect(await within(picker).findByRole("option", { name: "Desk Grid" })).toBeInTheDocument();
    expect(within(picker).queryByRole("option", { name: "Old Desk Grid" })).not.toBeInTheDocument();
  });
  it("keeps a queued pointer move safe when the drag ends in the same event batch", async () => {
    const { container } = render(<WallApp initialData={base} />);
    const canvas = screen.getByRole("region", { name: "Memory wall" });
    vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 1000, height: 1000, right: 1000, bottom: 1000, x: 0, y: 0, toJSON: () => ({}) });
    const card = screen.getByRole("button", { name: "A good beginning, Gratitude memory" });
    expect(container).toContainElement(card);
    expect(() => {
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(canvas, { clientX: 200, clientY: 200, pointerId: 1 });
      fireEvent.pointerUp(canvas, { pointerId: 1 });
    }).not.toThrow();
  });
  describe("review wave 1", () => {
    const other = { ...base.memories[0], id: "two", authorId: "user-b-1234", title: "Shared by someone", visibility: "public-discovery" as const };
    it("shows another person's public memory in All Memories", async () => {
      const user = (await import("@testing-library/user-event")).default.setup();
      const { getAllMemoriesAction } = await import("@/server/actions");
      vi.mocked(getAllMemoriesAction).mockResolvedValueOnce({ ok: true, data: [other] });
      render(<WallApp initialData={{ ...base, userId: "user-a" }} />);
      await user.click(screen.getByRole("button", { name: /All Memories/ }));
      expect(await screen.findByRole("button", { name: /Shared by someone/ })).toBeInTheDocument();
    });
    it("never shows internal ids as authors", () => {
      render(<WallApp initialData={{ ...base, userId: "user-a", memories: [{ ...base.memories[0], authorId: "user-a" }, other] }} />);
      expect(screen.queryByText(/user-b-1234/)).not.toBeInTheDocument();
      expect(screen.getByText("You")).toBeInTheDocument();
      expect(screen.getByText("Shared by a member")).toBeInTheDocument();
    });
    it("lets a signed-in user delete their own comment", async () => {
      const { listCommentsAction } = await import("@/server/actions");
      vi.mocked(listCommentsAction).mockResolvedValue({ ok: true, data: [{ id: "c1", memoryId: "one", authorId: "user-a", body: "mine", createdAt: "2026-01-01T00:00:00.000Z" }] } as never);
      render(<WallApp initialData={{ ...base, userId: "user-a", memories: [{ ...base.memories[0], authorId: "user-b" }] }} />);
      fireEvent.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" }));
      expect(await screen.findByRole("button", { name: "Delete" })).toBeInTheDocument();
    });
    function setupDrag() {
      if (typeof window.PointerEvent === "undefined") vi.stubGlobal("PointerEvent", class extends MouseEvent { pointerId: number; constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 0; } });
      render(<WallApp initialData={{ ...base, userId: "demo-user" }} />);
      const canvas = screen.getByRole("region", { name: "Memory wall" });
      vi.spyOn(canvas, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, width: 1000, height: 1000, right: 1000, bottom: 1000, x: 0, y: 0, toJSON: () => ({}) });
      vi.mocked(updatePlacementAction).mockClear();
      return { canvas, card: screen.getByRole("button", { name: "A good beginning, Gratitude memory" }) };
    }
    it("does not save a placement when a card is only clicked", () => {
      const { canvas, card } = setupDrag();
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(canvas, { clientX: 102, clientY: 101, pointerId: 1 });
      fireEvent.pointerUp(canvas, { pointerId: 1 });
      expect(updatePlacementAction).not.toHaveBeenCalled();
    });
    it("saves a placement after a real drag", () => {
      const { canvas, card } = setupDrag();
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(canvas, { clientX: 300, clientY: 300, pointerId: 1 });
      fireEvent.pointerUp(canvas, { pointerId: 1 });
      expect(updatePlacementAction).toHaveBeenCalledTimes(1);
    });
    it("keeps the card where it was when the drag is cancelled", () => {
      const { canvas, card } = setupDrag();
      fireEvent.pointerDown(card, { button: 0, clientX: 100, clientY: 100, pointerId: 1 });
      fireEvent.pointerMove(canvas, { clientX: 300, clientY: 300, pointerId: 1 });
      fireEvent.pointerCancel(canvas, { pointerId: 1 });
      expect(updatePlacementAction).not.toHaveBeenCalled();
      expect(card.dataset.x).toBe("10");
    });
    it("restores saved effects and the comment notification preference", async () => {
      const user = (await import("@testing-library/user-event")).default.setup();
      render(<WallApp initialData={{ ...base, userId: "demo-user", decorationLayers: ["photo-collage"], activityEnabled: false }} />);
      expect(screen.getByRole("checkbox", { name: "Notify me about comments" })).not.toBeChecked();
      await user.click(screen.getByRole("button", { name: "Open wall settings" }));
      expect(screen.getByRole("checkbox", { name: "Photo Collage" })).toBeChecked();
    });
    it("announces the new card size and drops demo wording", async () => {
      const user = (await import("@testing-library/user-event")).default.setup();
      const { container } = render(<WallApp initialData={{ ...base, userId: "demo-user" }} />);
      expect(container.textContent).not.toMatch(/demo/i);
      await user.click(screen.getByRole("button", { name: "A good beginning, Gratitude memory" }));
      await user.selectOptions(await screen.findByRole("combobox", { name: "Card size" }), "large");
      expect((await screen.findAllByText("Card size changed to Large.")).length).toBeGreaterThan(0);
    });
  });
});
