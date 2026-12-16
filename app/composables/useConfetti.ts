import canvasConfetti, { type Options } from "canvas-confetti";

export function useConfetti() {
  function fire(particleRatio: number, opts: Options) {
    canvasConfetti({
      origin: { y: 0.6 },
      ...opts,
      particleCount: Math.floor(200 * particleRatio),
    });
  }

  function confetti() {
    fire(0.25, { spread: 26, startVelocity: 55 });
    fire(0.2, { spread: 60 });
    fire(0.35, { spread: 100, decay: 0.91, scalar: 0.8 });
    fire(0.1, { spread: 120, startVelocity: 25, decay: 0.92, scalar: 1.2 });

    setTimeout(() => fire(0.25, { spread: 70 }), 200);
    setTimeout(() => fire(0.25, { spread: 70 }), 360);
    setTimeout(() => fire(0.65, { spread: 140, startVelocity: 55 }), 560);
  }

  return { confetti };
}
