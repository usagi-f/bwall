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
 * Matrix character properties
 */
export interface MatrixChar {
  x: number;
  y: number;
  z: number;
  char: string;
  speed: number;
  brightness: number;
  hueShift: number;
  originalX: number;
  changeTimer: number;
  changeInterval: number;
}

/**
 * Create a new matrix character
 */
export function createMatrixChar(
  x: number,
  startY: number,
  columnIndex: number,
  rowIndex: number
): MatrixChar {
  return {
    x,
    y: startY,
    z: 0,
    char: getRandomCharacter(),
    speed: 0.5 + Math.random() * 1.5,
    brightness: Math.random(),
    hueShift: Math.random() * 0.2 - 0.1,
    originalX: x,
    changeTimer: 0,
    changeInterval: 500 + Math.random() * 2000,
  };
}

/**
 * Update character position and properties
 */
export function updateMatrixChar(
  char: MatrixChar,
  deltaTime: number,
  screenHeight: number,
  pointerPos: NormalizedPosition | null,
  avoidanceRadius: number,
  avoidanceStrength: number
): MatrixChar {
  const updated = { ...char };

  // Update position
  updated.y -= char.speed * deltaTime * 0.05;

  // Reset if off screen
  if (updated.y < -screenHeight / 2 - 50) {
    updated.y = screenHeight / 2 + 50;
    updated.char = getRandomCharacter();
    updated.brightness = Math.random();
  }

  // Character change timer
  updated.changeTimer += deltaTime;
  if (updated.changeTimer >= updated.changeInterval) {
    updated.changeTimer = 0;
    updated.char = getRandomCharacter();
  }

  // Mouse avoidance effect
  if (pointerPos) {
    const pointerX = pointerPos.x * (screenHeight * 0.8);
    const pointerY = pointerPos.y * (screenHeight / 2);
    const dx = updated.x - pointerX;
    const dy = updated.y - pointerY;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < avoidanceRadius && distance > 0) {
      const force = ((avoidanceRadius - distance) / avoidanceRadius) * avoidanceStrength;
      updated.x = updated.originalX + (dx / distance) * force;
    } else {
      // Return to original position
      updated.x += (updated.originalX - updated.x) * 0.05;
    }
  } else {
    updated.x += (updated.originalX - updated.x) * 0.05;
  }

  return updated;
}
