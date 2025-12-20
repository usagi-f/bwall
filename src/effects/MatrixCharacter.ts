import type { NormalizedPosition } from "../schemas/interaction";
import { type MatrixConfig, defaultMatrixConfig } from "../config/matrixConfig";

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
  phase: number;
  phaseSpeed: number;
  swayAmplitude: number;
  breathPhase: number;
  breathSpeed: number;
  life: number;
  targetLife: number;
  depth: number;
}

/**
 * Create a new matrix character with organic properties
 */
export function createMatrixChar(
  x: number,
  startY: number,
  _columnIndex: number,
  _rowIndex: number,
  config: MatrixConfig = defaultMatrixConfig
): MatrixChar {
  const depth = 0.5 + Math.random() * 0.5;
  const { speed, sway, brightness, color, characterChange } = config;

  return {
    x,
    y: startY,
    z: (1 - depth) * 2,
    char: getRandomCharacter(),
    speed: (speed.min + Math.random() * speed.range) * depth,
    brightness: brightness.baseMin + Math.random() * brightness.baseRange,
    baseBrightness: brightness.baseMin + Math.random() * brightness.baseRange,
    hueShift: Math.random() * color.hueShiftRange - color.hueShiftRange / 2,
    originalX: x,
    changeTimer: 0,
    changeInterval: characterChange.intervalMin + Math.random() * characterChange.intervalRange,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: sway.phaseSpeedMin + Math.random() * sway.phaseSpeedRange,
    swayAmplitude: sway.amplitudeMin + Math.random() * sway.amplitudeRange,
    breathPhase: Math.random() * Math.PI * 2,
    breathSpeed: brightness.breathSpeedMin + Math.random() * brightness.breathSpeedRange,
    life: Math.random(),
    targetLife: Math.random() > 0.3 ? 1 : 0.2,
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
  screenWidth: number,
  screenHeight: number,
  pointerPos: NormalizedPosition | null,
  avoidanceRadius: number,
  avoidanceStrength: number,
  globalTime: number,
  config: MatrixConfig = defaultMatrixConfig
): MatrixChar {
  const updated = { ...char };
  const { speed, sway, brightness, life, characterChange } = config;

  // Update phase for wave motion
  updated.phase += char.phaseSpeed * deltaTime;
  updated.breathPhase += char.breathSpeed * deltaTime;

  // Organic falling with speed variation
  const speedVariation = 1 + Math.sin(globalTime * speed.variationFrequency + char.phase) * speed.variationAmplitude;
  updated.y -= char.speed * deltaTime * speed.multiplier * speedVariation;

  // Gentle horizontal sway
  const swayOffset = Math.sin(updated.phase + updated.y * sway.yInfluence) * char.swayAmplitude;
  const targetX = char.originalX + swayOffset;

  // Breathing brightness effect
  const breathEffect = Math.sin(updated.breathPhase) * brightness.breathAmplitude;
  updated.brightness = char.baseBrightness + breathEffect;

  // Life transition
  updated.life = lerp(updated.life, updated.targetLife, life.transitionSpeed);

  // Occasionally change target life
  if (Math.random() < life.changeChance * deltaTime) {
    updated.targetLife = Math.random() > 0.2 ? 0.7 + Math.random() * 0.3 : 0.1 + Math.random() * 0.2;
  }

  // Reset if off screen
  if (updated.y < -screenHeight / 2 - 20) {
    updated.y = screenHeight / 2 + 10 + Math.random() * 30;
    updated.char = getRandomCharacter();
    updated.baseBrightness = brightness.baseMin + Math.random() * brightness.baseRange;
    updated.targetLife = Math.random() > 0.3 ? 0.8 + Math.random() * 0.2 : 0.2;
    updated.life = 0;
  }

  // Character change timer
  updated.changeTimer += deltaTime;
  if (updated.changeTimer >= updated.changeInterval) {
    updated.changeTimer = 0;
    updated.changeInterval = characterChange.intervalMin + Math.random() * characterChange.intervalRange;
    if (Math.random() > characterChange.keepChance) {
      updated.char = getRandomCharacter();
    }
  }

  // Mouse/touch interaction
  if (pointerPos) {
    const pointerX = pointerPos.x * (screenWidth / 2);
    const pointerY = pointerPos.y * (screenHeight / 2);
    const dx = updated.x - pointerX;
    const dy = updated.y - pointerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < avoidanceRadius && distance > 0) {
      const normalizedDist = distance / avoidanceRadius;
      const force = easeInOut(1 - normalizedDist) * avoidanceStrength;
      const pushX = (dx / distance) * force;
      const pushY = (dy / distance) * force * 0.3;
      updated.x = lerp(updated.x, char.originalX + pushX + swayOffset, 0.1);
      updated.y += pushY * 0.01;
      updated.brightness = Math.min(1, updated.brightness + force * 0.1);
    } else {
      updated.x = lerp(updated.x, targetX, 0.03);
    }
  } else {
    updated.x = lerp(updated.x, targetX, 0.03);
  }

  return updated;
}

/**
 * Calculate global wave effect for coordinated movement
 */
export function getGlobalWaveOffset(
  x: number,
  y: number,
  time: number,
  config: MatrixConfig = defaultMatrixConfig
): number {
  const { wave } = config;
  const wave1 = Math.sin(x * wave.xFrequency + time * wave.xTimeSpeed) * wave.xAmplitude;
  const wave2 = Math.sin(y * wave.yFrequency + time * wave.yTimeSpeed) * wave.yAmplitude;
  return wave1 + wave2;
}
