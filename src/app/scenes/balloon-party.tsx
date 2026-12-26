import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { categoryMeta, type Coordinate, type MemorySizePreset } from "@/domain/memory";
import { surprise } from "@/app/scenes/effects";
import "@/app/scenes/balloon-party.css";

const CORAL = categoryMeta.milestone.color;
const MUSTARD = categoryMeta.gratitude.color;
const SAGE = categoryMeta.growth.color;
const BLUE = categoryMeta.intention.color;
const ROSE = categoryMeta.kindness.color;

/** Paper colours for every puff and burst in this scene. */
export const confetti = [CORAL, MUSTARD, SAGE, BLUE, ROSE];

const WIDTHS: Record<MemorySizePreset, string> = {
  small: "clamp(150px, 20%, 210px)",
  default: "clamp(170px, 24%, 245px)",
  large: "clamp(200px, 28%, 285px)",
};

/** Keeps a card on the wall with room for its balloon above it. */
export function cardStyle({ x, y }: Coordinate, size: MemorySizePreset = "default"): CSSProperties {
  const width = WIDTHS[size];
  return { width, left: `min(${x}%, 100% - ${width} - 6px)`, top: `min(max(88px, ${y}%), 100% - 200px)` };
}

// A tap on scenery is its own action: it must not open or drag the card underneath.
const keepFromCard = (event: PointerEvent) => event.stopPropagation();
const play = (event: MouseEvent<HTMLElement>) => { event.stopPropagation(); surprise(event.currentTarget); };
const tappable = { "aria-hidden": true, "data-surprise": true, onPointerDown: keepFromCard, onClick: play } as const;

function BalloonShape({ color }: { color: string }) {
  return <>
    <path d="M24 2C12 2 3 11 3 23c0 13 12 26 21 28 9-2 21-15 21-28C45 11 36 2 24 2Z" fill={color} />
    <path d="M21 50h6l3 6H18Z" fill={color} />
    <path d="M12 20c1-6 5-10 10-11" fill="none" stroke="#fff" strokeOpacity=".65" strokeWidth="4" strokeLinecap="round" />
  </>;
}

/** The balloon a card hangs from. Decorative: keyboard users get the same surprise from Play. */
export function Fastener({ color }: { color: string }) {
  return <span {...tappable} data-color={color} className="balloon">
    <svg viewBox="0 0 48 80" width="48" height="80">
      <path className="balloon-string" d="M24 55c-6 8 7 14 0 25" />
      <BalloonShape color={color} />
    </svg>
  </span>;
}

const FLAGS = 18;

/** Clouds, bunting and the two set pieces. The set pieces are separate elements so a narrow wall can reorder them. */
export function Backdrop() {
  return <>
    <div aria-hidden="true" className="party-sky">
      {["party-cloud-a", "party-cloud-b"].map((cloud) => <svg key={cloud} className={`party-cloud ${cloud}`} viewBox="0 0 200 90">
        <path d="M38 82c-42 0-42-48-4-48 0-30 42-40 56-14 18-24 62-14 60 18 44-6 50 44 10 44Z" fill="#fff" />
      </svg>)}
      <div className="party-bunting">
        <svg viewBox="0 0 100 24" preserveAspectRatio="none"><path d="M0 4Q25 32 50 4T100 4" fill="none" stroke="#8a6d55" strokeWidth="1.2" vectorEffect="non-scaling-stroke" /></svg>
        {Array.from({ length: FLAGS }, (_, index) => {
          const along = (index + 0.5) / FLAGS;
          const swag = (along * 2) % 1;
          return <i key={index} style={{ left: `${along * 100}%`, top: 4 + 56 * swag * (1 - swag), background: confetti[index % confetti.length] }} />;
        })}
      </div>
    </div>
    <span {...tappable} data-color={CORAL} className="set-piece set-piece-bunch">
      <svg viewBox="0 0 130 180" width="130" height="180">
        <path className="balloon-string" d="M35 62C38 110 66 130 62 172M92 56C96 108 64 132 62 172M64 100c10 30-8 48-2 72" />
        <g transform="translate(11 8)"><BalloonShape color={MUSTARD} /></g>
        <g transform="translate(68 2)"><BalloonShape color={BLUE} /></g>
        <g transform="translate(40 46)"><BalloonShape color={CORAL} /></g>
        <path d="M62 172c-16-12-24 8 0 0 24 8 16-12 0 0Z" fill={ROSE} />
      </svg>
    </span>
    <span {...tappable} data-color={SAGE} className="set-piece set-piece-gifts">
      <svg viewBox="0 0 150 180" width="150" height="180">
        <path className="balloon-string" d="M108 56c-10 20 10 34-4 62" />
        <g transform="translate(84 2)"><BalloonShape color={SAGE} /></g>
        <rect x="14" y="118" width="96" height="58" rx="6" fill={CORAL} />
        <rect x="56" y="118" width="12" height="58" fill={MUSTARD} />
        <rect x="36" y="82" width="56" height="36" rx="5" fill={BLUE} />
        <rect x="59" y="82" width="10" height="36" fill="#fdeedd" />
        <path d="M64 82c-22-22-30 4 0 0 30 4 22-22 0 0Z" fill="#fdeedd" />
        <rect x="112" y="142" width="32" height="34" rx="4" fill={ROSE} />
        <rect x="124" y="142" width="8" height="34" fill="#fdeedd" />
      </svg>
    </span>
  </>;
}
