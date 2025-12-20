import type { NormalizedPosition } from "../schemas/interaction";

/**
 * Characters used in the matrix rain effect
 * Only standard alphanumeric characters as per requirements
 */
export const MATRIX_CHARACTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/**
 * Get a random character from the matrix character set
 */
export function getRandomCharacter(): string {
  return MATRIX_CHARACTERS[Math.floor(Math.random() * MATRIX_CHARACTERS.length)] ?? "A";
}

/**
 * Matrix character properties with organic movement parameters
 */
export interface MatrixChar {
  x: number;
  y: number;
  z: number;
  char: string;
  speed: number;
  brightness: number;
  baseBrightness: number;
  hueShift: number;
  originalX: number;
  changeTimer: number;
  changeInterval: number;
  // Organic movement parameters
  phase: number;
  phaseSpeed: number;
  swayAmplitude: number;
  breathPhase: number;
  breathSpeed: number;
  life: number; // 0-1, affects visibility
  targetLife: number;
  depth: number; // z-depth for parallax
}

/**
 * Create a new matrix character with organic properties
 */
export function createMatrixChar(
  x: number,
  startY: number,
  columnIndex: number,
  rowIndex: number
): MatrixChar {
  const depth = 0.5 + Math.random() * 0.5; // 0.5-1.0, affects size and speed
  return {
    x,
    y: startY,
    z: (1 - depth) * 2, // farther = smaller z
    char: getRandomCharacter(),
    speed: (0.08 + Math.random() * 0.12) * depth, // Much slower, depth affects speed
    brightness: 0.3 + Math.random() * 0.4,
    baseBrightness: 0.3 + Math.random() * 0.4,
    hueShift: Math.random() * 0.15 - 0.075,
    originalX: x,
    changeTimer: 0,
    changeInterval: 3000 + Math.random() * 8000, // Much slower character changes
    // Organic movement
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: 0.0005 + Math.random() * 0.001, // Very slow phase progression
    swayAmplitude: 0.02 + Math.random() * 0.04, // Subtle sway
    breathPhase: Math.random() * Math.PI * 2,
    breathSpeed: 0.001 + Math.random() * 0.002, // Slow breathing
    life: Math.random(),
    targetLife: Math.random() > 0.3 ? 1 : 0.2, // Most visible, some dim
    depth,
  };
}

/**
 * Smooth interpolation helper
 */
function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Ease in-out function for smoother transitions
 */
function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

/**
 * Update character with organic, lifelike movement
 */
export function updateMatrixChar(
  char: MatrixChar,
  deltaTime: number,
  screenHeight: number,
  pointerPos: NormalizedPosition | null,
  avoidanceRadius: number,
  avoidanceStrength: number,
  globalTime: number
): MatrixChar {
  const updated = { ...char };

  // Update phase for wave motion
  updated.phase += char.phaseSpeed * deltaTime;
  updated.breathPhase += char.breathSpeed * deltaTime;

  // Organic falling - very slow, with slight acceleration variation
  const speedVariation = 1 + Math.sin(globalTime * 0.0003 + char.phase) * 0.2;
  updated.y -= char.speed * deltaTime * 0.008 * speedVariation;

  // Gentle horizontal sway - like seaweed or floating particles
  const swayOffset = Math.sin(updated.phase + updated.y * 0.1) * char.swayAmplitude;
  const targetX = char.originalX + swayOffset;

  // Breathing brightness effect
  const breathEffect = Math.sin(updated.breathPhase) * 0.15;
  updated.brightness = char.baseBrightness + breathEffect;

  // Life transition (fade in/out organically)
  updated.life = lerp(updated.life, updated.targetLife, 0.01);

  // Occasionally change target life for organic appearance/disappearance
  if (Math.random() < 0.0001 * deltaTime) {
    updated.targetLife = Math.random() > 0.2 ? 0.7 + Math.random() * 0.3 : 0.1 + Math.random() * 0.2;
  }

  // Reset if off screen - with variation
  if (updated.y < -screenHeight / 2 - 20) {
    updated.y = screenHeight / 2 + 10 + Math.random() * 30;
    updated.char = getRandomCharacter();
    updated.baseBrightness = 0.3 + Math.random() * 0.4;
    updated.targetLife = Math.random() > 0.3 ? 0.8 + Math.random() * 0.2 : 0.2;
    updated.life = 0; // Fade in when recycled
  }

  // Character change timer - very slow, organic changes
  updated.changeTimer += deltaTime;
  if (updated.changeTimer >= updated.changeInterval) {
    updated.changeTimer = 0;
    updated.changeInterval = 3000 + Math.random() * 8000;
    // Smooth transition: sometimes keep the same character
    if (Math.random() > 0.3) {
      updated.char = getRandomCharacter();
    }
  }

  // Mouse/touch interaction - gentle avoidance
  if (pointerPos) {
    const pointerX = pointerPos.x * (screenHeight * 0.8);
    const pointerY = pointerPos.y * (screenHeight / 2);
    const dx = updated.x - pointerX;
    const dy = updated.y - pointerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < avoidanceRadius && distance > 0) {
      const normalizedDist = distance / avoidanceRadius;
      const force = easeInOut(1 - normalizedDist) * avoidanceStrength;
      const pushX = (dx / distance) * force;
      const pushY = (dy / distance) * force * 0.3; // Less vertical push
      updated.x = lerp(updated.x, char.originalX + pushX + swayOffset, 0.1);
      updated.y += pushY * 0.01;
      // Brighten when interacted with
      updated.brightness = Math.min(1, updated.brightness + force * 0.1);
    } else {
      // Smoothly return to natural position with sway
      updated.x = lerp(updated.x, targetX, 0.03);
    }
  } else {
    // Natural sway motion
    updated.x = lerp(updated.x, targetX, 0.03);
  }

  return updated;
}

/**
 * Calculate global wave effect for coordinated movement
 */
export function getGlobalWaveOffset(x: number, y: number, time: number): number {
  const wave1 = Math.sin(x * 0.5 + time * 0.0002) * 0.02;
  const wave2 = Math.sin(y * 0.3 + time * 0.00015) * 0.015;
  return wave1 + wave2;
}
