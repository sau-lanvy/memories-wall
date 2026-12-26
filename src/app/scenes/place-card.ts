import type { CSSProperties } from "react";
import type { Coordinate, MemorySizePreset } from "@/domain/memory";

const WIDTHS: Record<MemorySizePreset, string> = {
  small: "clamp(150px, 20%, 210px)",
  default: "clamp(170px, 24%, 245px)",
  large: "clamp(200px, 28%, 285px)",
};

/** Places a card in a playful scene, keeping it on the wall with headroom for its fastener. */
export function placeCard({ x, y }: Coordinate, size: MemorySizePreset = "default", headroom: number): CSSProperties {
  const width = WIDTHS[size];
  return { width, left: `min(${x}%, 100% - ${width} - 6px)`, top: `min(max(${headroom}px, ${y}%), 100% - 200px)` };
}
