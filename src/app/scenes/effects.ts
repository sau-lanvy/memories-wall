import { prefersReducedMotion } from "@/app/wall-motion";

export const CONFETTI_LIMIT = 40;

/** Surprises stay still unless the surface is Lively, and always for people who ask for reduced motion. */
export const isStill = (element: Element) => !element.closest(".motion-lively") || prefersReducedMotion();

/** A puff of paper confetti in the wall's confetti layer. Finished pieces remove themselves. */
export function burst(root: Element | null, origin: { x: number; y: number }, colors: string[], count: number, spread = 70) {
  const layer = root?.querySelector<HTMLElement>(".confetti-layer");
  if (!layer || typeof layer.animate !== "function") return;
  const pieces = Math.min(count, CONFETTI_LIMIT - layer.childElementCount);
  for (let index = 0; index < pieces; index += 1) {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    piece.style.left = `${origin.x}px`;
    piece.style.top = `${origin.y}px`;
    piece.style.backgroundColor = colors[index % colors.length];
    layer.append(piece);
    const angle = (index / pieces) * Math.PI * 2;
    const reach = spread * (0.5 + ((index * 7) % 5) / 8);
    const x = Math.cos(angle) * reach;
    const y = Math.sin(angle) * reach;
    piece.animate([
      { translate: "0 0", rotate: "0deg", opacity: 1 },
      { translate: `${x}px ${y}px`, rotate: `${180 + index * 23}deg`, opacity: 1, offset: 0.55 },
      { translate: `${x * 1.15}px ${y + 44}px`, rotate: `${320 + index * 23}deg`, opacity: 0 },
    ], { duration: 700, easing: "cubic-bezier(.2,.7,.4,1)" }).onfinish = () => piece.remove();
  }
}

/** The element's centre in the wall's own coordinates. */
function centreIn(root: Element, element: Element) {
  const wall = root.getBoundingClientRect();
  const box = element.getBoundingClientRect();
  return { x: box.left - wall.left + box.width / 2, y: box.top - wall.top + root.scrollTop + box.height / 2 };
}

/** A tapped set piece or balloon wobbles and lets out confetti. It never pops and nothing is saved. */
export function surprise(element: HTMLElement, pieces = 10) {
  if (isStill(element)) {
    element.toggleAttribute("data-surprised");
    return;
  }
  element.animate?.([0, 16, -12, 8, -4, 0].map((degrees) => ({ rotate: `${degrees}deg` })), { duration: 900, easing: "ease-in-out" });
  const root = element.closest(".living-wall");
  if (root) burst(root, centreIn(root, element), [element.dataset.color ?? "#c16e54", "#fdfcfa", "#e9c349"], pieces, 48);
}

/** Every surprise in the scene at once, for the Play button. */
export function playSurprises(root: Element | null) {
  const targets = Array.from(root?.querySelectorAll<HTMLElement>("[data-surprise]") ?? []);
  targets.forEach((target) => surprise(target, Math.max(4, Math.floor(CONFETTI_LIMIT / targets.length))));
}

/** A moved card squashes, settles and leaves a puff in its category colour. */
export function dropCard(card: HTMLElement, color: string) {
  if (isStill(card)) return;
  card.animate?.([{ scale: "1.07 .91" }, { scale: ".97 1.04", offset: 0.45 }, { scale: "1" }], { duration: 380, easing: "ease-out" });
  const root = card.closest(".living-wall");
  if (!root) return;
  const centre = centreIn(root, card);
  burst(root, { x: centre.x, y: centre.y + card.offsetHeight / 2 }, [color], 8, 46);
}
