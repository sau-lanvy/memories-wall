import type { CSSProperties, MouseEvent } from "react";
import { categoryMeta, type Coordinate, type MemorySizePreset } from "@/domain/memory";
import { isStill, surprise } from "@/app/scenes/effects";
import { placeCard } from "@/app/scenes/place-card";
import "@/app/scenes/rocket-night.css";

const GOLD = "#ffd977";
const CORAL = categoryMeta.milestone.color;
const BLUE = categoryMeta.intention.color;

/** A card lands just after the rocket has passed its part of the sky. */
export function cardStyle(coordinates: Coordinate, size?: MemorySizePreset): CSSProperties {
  return { ...placeCard(coordinates, size, 28), "--land-delay": `${150 + coordinates.x * 9}ms` } as CSSProperties;
}

/** The chunky star magnet holding a card. */
export function Fastener({ color }: { color: string }) {
  return <span aria-hidden="true" className="fastener star-magnet">
    <svg viewBox="0 0 48 48" width="46" height="46">
      <path d="m24 7 4.9 10 11 1.6-8 7.8 1.9 11L24 32.2l-9.8 5.2 1.9-11-8-7.8 11-1.6Z" fill={color} stroke={color} strokeWidth="8" strokeLinejoin="round" />
      <path d="m17 20 4-1 2.6-5.4" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>;
}

/** A streak across the sky, behind the cards. In a still scene it simply appears, and a second go removes it. */
function shootStar(sky: Element | null | undefined, x: number, y: number) {
  if (!sky) return;
  const still = isStill(sky);
  const resting = sky.querySelector(".shooting-star.is-still");
  if (still && resting) {
    resting.remove();
    return;
  }
  if (sky.querySelectorAll(".shooting-star").length >= 3) return;
  const star = document.createElement("i");
  star.className = still ? "shooting-star is-still" : "shooting-star";
  star.style.left = `${x}px`;
  star.style.top = `${y}px`;
  sky.append(star);
  if (still) return;
  const flight = star.animate?.([
    { translate: "0 0", opacity: 0 },
    { translate: "70px 38px", opacity: 1, offset: 0.35 },
    { translate: "220px 118px", opacity: 0 },
  ], { duration: 900, easing: "ease-out" });
  if (flight) flight.onfinish = () => star.remove();
}

/** The sleepy moon opens or closes its eyes. */
function wakeMoon(moon: HTMLElement) {
  moon.toggleAttribute("data-awake");
  if (!isStill(moon)) moon.animate?.([{ scale: "1" }, { scale: "1.1", offset: 0.4 }, { scale: "1" }], { duration: 450, easing: "ease-out" });
}

/** Every surprise at once, for the Play button. */
export function play(wall: Element | null) {
  const moon = wall?.querySelector<HTMLElement>(".night-moon");
  const planet = wall?.querySelector<HTMLElement>(".night-planet");
  if (moon) wakeMoon(moon);
  if (planet) surprise(planet);
  shootStar(wall?.querySelector(".night-sky"), (wall?.clientWidth ?? 0) * 0.22, 40);
}

const skyTap = (event: MouseEvent<HTMLElement>) => {
  const box = event.currentTarget.getBoundingClientRect();
  shootStar(event.currentTarget, event.clientX - box.left, event.clientY - box.top);
};

// The first ten twinkle; the rest are still, which keeps the wall under its limit of endless animations.
const STARS: [number, number][] = [[7, 6], [22, 11], [37, 5], [49, 48], [63, 7], [73, 44], [96, 50], [2, 40], [31, 90], [69, 93], [15, 3], [29, 46], [44, 13], [57, 4], [70, 12], [25, 71], [50, 89], [75, 68], [97, 33], [12, 92], [88, 92], [61, 46], [39, 44], [83, 4]];

/** Night sky, the rocket that crosses it on arrival, and two set pieces: the moon and a ringed planet. */
export function Backdrop() {
  return <>
    <div aria-hidden="true" className="night-sky" onClick={skyTap}>
      {STARS.map(([x, y], index) => <i key={index} className={`night-star ${index < 10 ? "twinkle" : ""}`} style={{ left: `${x}%`, top: `${y}%`, "--on": `${200 + x * 9}ms`, "--cycle": `${3 + (index % 4) * 0.6}s`, "--offset": `${-(index % 5) * 0.9}s` } as CSSProperties} />)}
    </div>
    <span aria-hidden="true" data-surprise className="set-piece set-piece-header night-moon" onClick={(event) => wakeMoon(event.currentTarget)}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="46" fill="#f6efd5" />
        <g fill="#e6dbb4"><circle cx="27" cy="28" r="8" /><circle cx="72" cy="74" r="10" /><circle cx="76" cy="31" r="5" /></g>
        <g className="moon-asleep" fill="none" stroke="#4a4560" strokeWidth="3.5" strokeLinecap="round"><path d="M29 48q8 8 16 0M58 48q8 8 16 0" /></g>
        <g className="moon-awake"><g fill="#4a4560"><circle cx="37" cy="48" r="7" /><circle cx="66" cy="48" r="7" /></g><g fill="#fff"><circle cx="39.5" cy="45.5" r="2.4" /><circle cx="68.5" cy="45.5" r="2.4" /></g></g>
        <path d="M43 66q8 7 16 0" fill="none" stroke="#4a4560" strokeWidth="3.5" strokeLinecap="round" />
        <g fill="#e8a08a" opacity=".55"><circle cx="24" cy="61" r="6" /><circle cx="78" cy="57" r="6" /></g>
      </svg>
    </span>
    <span aria-hidden="true" data-surprise data-color={GOLD} className="set-piece set-piece-footer night-planet" onClick={(event) => surprise(event.currentTarget)}>
      <svg viewBox="0 0 130 100">
        <circle cx="65" cy="50" r="30" fill={CORAL} />
        <path d="M39 37q26 10 52 0M36 56q29 12 58 0" fill="none" stroke="#e8a08a" strokeWidth="6" strokeLinecap="round" />
        <path d="M37 42C8 52 2 66 20 70c20 5 70-7 90-24 14-13 4-21-18-17" fill="none" stroke={GOLD} strokeWidth="6" strokeLinecap="round" />
      </svg>
    </span>
    <div aria-hidden="true" className="night-rocket">
      <span>
        <i />
        <svg viewBox="0 0 90 48" width="90" height="48">
          <path d="M18 17 6 6v15ZM18 31 6 42V27Z" fill={CORAL} />
          <path d="M14 14h34c20 0 34 6 38 10-4 4-18 10-38 10H14Z" fill="#fdfcfa" />
          <path d="M70 17c8 2 13 5 16 7-3 2-8 5-16 7Z" fill={CORAL} />
          <circle cx="50" cy="24" r="6.5" fill={BLUE} stroke="#d8d2c7" strokeWidth="2.5" />
        </svg>
      </span>
    </div>
  </>;
}
