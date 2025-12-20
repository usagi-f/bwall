import { z } from "zod";

/**
 * Schema for pointer/touch position
 */
export const PointerPositionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  timestamp: z.number().nonnegative(),
});

export type PointerPosition = z.infer<typeof PointerPositionSchema>;

/**
 * Schema for normalized coordinates (0-1 range)
 */
export const NormalizedPositionSchema = z.object({
  x: z.number().min(-1).max(1),
  y: z.number().min(-1).max(1),
});

export type NormalizedPosition = z.infer<typeof NormalizedPositionSchema>;

/**
 * Schema for click/tap interaction events
 */
export const InteractionEventSchema = z.object({
  type: z.enum(["click", "tap", "move", "touch-move"]),
  position: PointerPositionSchema,
  normalizedPosition: NormalizedPositionSchema,
});

export type InteractionEvent = z.infer<typeof InteractionEventSchema>;

/**
 * Schema for ripple effect configuration
 */
export const RippleConfigSchema = z.object({
  origin: NormalizedPositionSchema,
  startTime: z.number().nonnegative(),
  duration: z.number().positive().default(2000),
  maxRadius: z.number().positive().default(2),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#00ff41"),
});

export type RippleConfig = z.infer<typeof RippleConfigSchema>;

/**
 * Schema for animation configuration
 */
export const AnimationConfigSchema = z.object({
  speed: z.number().positive().min(0.1).max(10).default(1),
  density: z.number().positive().min(0.1).max(5).default(1),
  characterSize: z.number().positive().min(8).max(48).default(16),
  avoidanceRadius: z.number().nonnegative().default(100),
  avoidanceStrength: z.number().nonnegative().max(100).default(30),
});

export type AnimationConfig = z.infer<typeof AnimationConfigSchema>;

/**
 * Validate and parse pointer position
 */
export function parsePointerPosition(
  x: number,
  y: number,
  timestamp?: number
): PointerPosition {
  return PointerPositionSchema.parse({
    x,
    y,
    timestamp: timestamp ?? Date.now(),
  });
}

/**
 * Validate and parse normalized position
 */
export function parseNormalizedPosition(x: number, y: number): NormalizedPosition {
  return NormalizedPositionSchema.parse({
    x: Math.max(-1, Math.min(1, x)),
    y: Math.max(-1, Math.min(1, y)),
  });
}

/**
 * Convert screen coordinates to normalized coordinates
 */
export function screenToNormalized(
  screenX: number,
  screenY: number,
  width: number,
  height: number
): NormalizedPosition {
  const x = (screenX / width) * 2 - 1;
  const y = -(screenY / height) * 2 + 1;
  return parseNormalizedPosition(x, y);
}
