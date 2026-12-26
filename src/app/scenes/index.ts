import { useEffect, useState, type ComponentType, type CSSProperties } from "react";
import type { Coordinate, MemorySizePreset, TemplateVisualTreatment } from "@/domain/memory";
import "@/app/scenes/scene.css";

/** What a composition's scene supplies. Its arrival and movement live in the module's stylesheet. */
export type SceneModule = {
  /** Sky and set pieces, drawn behind the cards. */
  Backdrop: ComponentType;
  /** What holds a card up, in place of the pin. */
  Fastener: ComponentType<{ color: string }>;
  cardStyle(coordinates: Coordinate, size: MemorySizePreset | undefined): CSSProperties;
  /** Every surprise at once, for the Play button. */
  play(wall: Element | null): void;
  /** Colours of the burst that ends a float-up arrival. */
  confetti?: string[];
};

type Scene = TemplateVisualTreatment["scene"];
const SCENES: Partial<Record<Scene, () => Promise<SceneModule>>> = {
  "balloon-sky": () => import("@/app/scenes/balloon-party"),
  "night-sky": () => import("@/app/scenes/rocket-night"),
};

/** Loads a scene only when a wall or preview uses it. Null for walls without one. */
export function useSceneModule(scene: Scene | undefined): SceneModule | null {
  const [loaded, setLoaded] = useState<{ scene: Scene; module: SceneModule } | null>(null);
  useEffect(() => {
    const load = scene && SCENES[scene];
    if (!scene || !load) return;
    let current = true;
    void load().then((module) => { if (current) setLoaded({ scene, module }); });
    return () => { current = false; };
  }, [scene]);
  return loaded && loaded.scene === scene ? loaded.module : null;
}
