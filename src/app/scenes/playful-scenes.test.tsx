import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { burst, CONFETTI_LIMIT } from "@/app/scenes/effects";
import { WallApp } from "@/app/wall-app";
import { updatePlacementAction, type WallData } from "@/server/actions";
import { WALL_TEMPLATES } from "@/server/wall-arrangement";

vi.mock("@/server/actions", async () => {
  const { WALL_TEMPLATES: templates } = await import("@/server/wall-arrangement");
  return {
    updatePlacementAction: vi.fn(),
    listWallTemplatesAction: vi.fn(() => Promise.resolve({ ok: true, data: templates })),
    getReactionAction: vi.fn(() => Promise.resolve({ ok: true, data: { memoryId: "one", reacted: false } })),
    listCommentsAction: vi.fn(() => Promise.resolve({ ok: true, data: [] })),
  };
});

const wall: WallData = { userId: "demo-user", snapToGrid: false, memories: [{ id: "one", authorId: "demo-user", title: "A good beginning", reflection: "I noticed it.", category: "gratitude", visibility: "private", communityIds: [], createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", placements: { personal: { freeform: { x: 3, y: 18 }, snapped: { x: 3, y: 18 }, sizePreset: "small" } } }] };

const animate = vi.fn(() => ({ onfinish: null }));

async function renderScene(templateId: string) {
  const template = WALL_TEMPLATES.find((item) => item.id === templateId)!;
  const view = render(<WallApp initialData={{ ...wall, templateId, templateVersion: template.version }} />);
  await screen.findByRole("button", { name: "Play" });
  return view;
}

async function renderParty() {
  const view = await renderScene("balloon-party");
  return { ...view, balloon: view.container.querySelector<HTMLElement>(".note-card .balloon")! };
}

beforeEach(() => { window.localStorage.clear(); animate.mockClear(); HTMLElement.prototype.animate = animate as unknown as HTMLElement["animate"]; });
afterEach(() => { delete (HTMLElement.prototype as Partial<HTMLElement>).animate; });

describe("Balloon Party", () => {
  it("hangs each card from a balloon that screen readers skip", async () => {
    const { container, balloon } = await renderParty();
    expect(balloon).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".note-pin")).toBeNull();
  });

  it("plays the surprise from the keyboard without saving anything", async () => {
    await renderParty();
    screen.getByRole("button", { name: "Play" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(animate).toHaveBeenCalled();
    expect(updatePlacementAction).not.toHaveBeenCalled();
  });

  it("makes the surprise a still change in Calm motion", async () => {
    window.localStorage.setItem("memories-wall:motion", "calm");
    const { balloon } = await renderParty();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(balloon).toHaveAttribute("data-surprised");
    expect(animate).not.toHaveBeenCalled();
  });

  it("does not open the memory when its balloon is tapped", async () => {
    const { balloon } = await renderParty();
    await userEvent.click(balloon);
    expect(screen.getByRole("button", { name: "A good beginning, Gratitude memory" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Rocket Night", () => {
  const renderNight = async () => {
    const view = await renderScene("rocket-night");
    return { ...view, moon: view.container.querySelector<HTMLElement>(".night-moon")! };
  };

  it("holds each card with a star magnet instead of a pin", async () => {
    const { container } = await renderNight();
    expect(container.querySelector(".note-card .star-magnet")).toHaveAttribute("aria-hidden", "true");
    expect(container.querySelector(".note-pin")).toBeNull();
  });

  it("wakes the moon and sends a shooting star from Play without saving anything", async () => {
    const { container, moon } = await renderNight();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(moon).toHaveAttribute("data-awake");
    expect(container.querySelector(".shooting-star")).not.toBeNull();
    expect(updatePlacementAction).not.toHaveBeenCalled();
  });

  it("sends a shooting star when the sky is tapped", async () => {
    const { container } = await renderNight();
    await userEvent.click(container.querySelector(".night-sky")!);
    expect(container.querySelector(".shooting-star")).not.toBeNull();
  });

  it("shows the surprises as still changes in Calm motion", async () => {
    window.localStorage.setItem("memories-wall:motion", "calm");
    const { container, moon } = await renderNight();
    await userEvent.click(screen.getByRole("button", { name: "Play" }));
    expect(moon).toHaveAttribute("data-awake");
    expect(container.querySelector(".shooting-star")).toHaveClass("is-still");
    expect(animate).not.toHaveBeenCalled();
  });
});

describe("confetti", () => {
  it("never shows more than the limit and removes finished pieces", () => {
    const pieces: { onfinish: null | (() => void) }[] = [];
    HTMLElement.prototype.animate = vi.fn(() => { const animation = { onfinish: null }; pieces.push(animation); return animation; }) as unknown as HTMLElement["animate"];
    const root = document.createElement("div");
    root.innerHTML = '<div class="confetti-layer"></div>';
    burst(root, { x: 0, y: 0 }, ["#c16e54"], 30);
    burst(root, { x: 0, y: 0 }, ["#c16e54"], 30);
    const layer = root.firstElementChild!;
    expect(layer.childElementCount).toBe(CONFETTI_LIMIT);
    pieces.forEach((piece) => piece.onfinish?.());
    expect(layer.childElementCount).toBe(0);
    delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  });
});
