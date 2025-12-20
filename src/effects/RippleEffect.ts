import type { NormalizedPosition, RippleConfig } from "../schemas/interaction";
import { RippleConfigSchema } from "../schemas/interaction";

/**
 * Active ripple instance
 */
export interface ActiveRipple {
  id: number;
  config: RippleConfig;
  currentRadius: number;
  opacity: number;
}

let rippleIdCounter = 0;

/**
 * Create a new ripple effect
 */
export function createRipple(
  position: NormalizedPosition,
  options?: Partial<Omit<RippleConfig, "origin" | "startTime">>
): ActiveRipple {
  const config = RippleConfigSchema.parse({
    origin: position,
    startTime: Date.now(),
    ...options,
  });

  return {
    id: ++rippleIdCounter,
    config,
    currentRadius: 0,
    opacity: 1,
  };
}

/**
 * Update ripple state
 * Returns null if ripple has completed
 */
export function updateRipple(ripple: ActiveRipple, currentTime: number): ActiveRipple | null {
  const elapsed = currentTime - ripple.config.startTime;
  const progress = elapsed / ripple.config.duration;

  if (progress >= 1) {
    return null;
  }

  // Easing function for smooth expansion
  const easedProgress = 1 - Math.pow(1 - progress, 3);

  return {
    ...ripple,
    currentRadius: easedProgress * ripple.config.maxRadius,
    opacity: 1 - easedProgress,
  };
}

/**
 * Calculate color influence from ripple at a given position
 */
export function getRippleInfluence(
  ripple: ActiveRipple,
  position: NormalizedPosition
): { intensity: number; hueShift: number } {
  const dx = position.x - ripple.config.origin.x;
  const dy = position.y - ripple.config.origin.y;
  const distance = Math.sqrt(dx * dx + dy * dy);

  // Create a ring effect
  const ringWidth = 0.15;
  const distanceFromRing = Math.abs(distance - ripple.currentRadius);

  if (distanceFromRing < ringWidth) {
    const ringIntensity = (1 - distanceFromRing / ringWidth) * ripple.opacity;
    return {
      intensity: ringIntensity,
      hueShift: 0.15 * ringIntensity, // Shift toward cyan
    };
  }

  return { intensity: 0, hueShift: 0 };
}

/**
 * Ripple manager for handling multiple active ripples
 */
export class RippleManager {
  private ripples: ActiveRipple[] = [];
  private maxRipples: number;

  constructor(maxRipples = 10) {
    this.maxRipples = maxRipples;
  }

  addRipple(position: NormalizedPosition): void {
    const ripple = createRipple(position);
    this.ripples.push(ripple);

    // Remove oldest ripples if we exceed max
    while (this.ripples.length > this.maxRipples) {
      this.ripples.shift();
    }
  }

  update(): void {
    const currentTime = Date.now();
    this.ripples = this.ripples
      .map((ripple) => updateRipple(ripple, currentTime))
      .filter((ripple): ripple is ActiveRipple => ripple !== null);
  }

  getRipples(): ReadonlyArray<ActiveRipple> {
    return this.ripples;
  }

  getTotalInfluence(position: NormalizedPosition): { intensity: number; hueShift: number } {
    let totalIntensity = 0;
    let totalHueShift = 0;

    for (const ripple of this.ripples) {
      const influence = getRippleInfluence(ripple, position);
      totalIntensity = Math.max(totalIntensity, influence.intensity);
      totalHueShift = Math.max(totalHueShift, influence.hueShift);
    }

    return { intensity: totalIntensity, hueShift: totalHueShift };
  }
}
