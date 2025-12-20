import { z } from "zod";

/**
 * Matrix Rain Configuration Schema
 */
export const MatrixConfigSchema = z.object({
  // Font settings
  font: z.object({
    /** URL to custom font file (woff/woff2). If null, uses system monospace */
    url: z.string().nullable().default("/bwall/fonts/Saved-by-Zero-Rg.woff"),
    /** Font family name to register */
    family: z.string().default("MatrixFont"),
    /** Font weight */
    weight: z.enum(["normal", "bold", "100", "200", "300", "400", "500", "600", "700", "800", "900"]).default("bold"),
    /** Fallback font if custom font fails to load */
    fallback: z.string().default("monospace"),
  }).default({}),

  // Character size
  character: z.object({
    /** Base size multiplier (0.01 - 0.1) */
    sizeMultiplier: z.number().min(0.01).max(0.1).default(0.025),
    /** Minimum size in viewport units */
    minSize: z.number().min(0.1).max(1).default(0.15),
    /** Maximum size in viewport units */
    maxSize: z.number().min(0.1).max(2).default(0.15),
    /** Depth-based size variation: size = minScale + depth * scaleRange */
    depthScaleMin: z.number().min(0.1).max(1).default(0.6),
    depthScaleRange: z.number().min(0).max(1).default(0.5),
  }).default({}),

  // Spacing
  spacing: z.object({
    /** Column spacing multiplier (relative to char size) */
    columnMultiplier: z.number().min(0.5).max(5).default(1.0),
    /** Row spacing multiplier (relative to char size) */
    rowMultiplier: z.number().min(0.5).max(5).default(1.8),
    /** Random offset for column positions (0-1) */
    columnRandomness: z.number().min(0).max(1).default(0.3),
  }).default({}),

  // Fall speed
  speed: z.object({
    /** Base fall speed minimum */
    min: z.number().min(0.01).max(1).default(0.01),
    /** Base fall speed range (added to min) */
    range: z.number().min(0).max(1).default(0.12),
    /** Speed multiplier applied to deltaTime */
    multiplier: z.number().min(0.001).max(0.1).default(0.008),
    /** Speed variation amplitude (0-1) */
    variationAmplitude: z.number().min(0).max(1).default(0.2),
    /** Speed variation frequency */
    variationFrequency: z.number().min(0.0001).max(0.01).default(0.0003),
  }).default({}),

  // Horizontal sway
  sway: z.object({
    /** Minimum sway amplitude */
    amplitudeMin: z.number().min(0).max(0.5).default(0.05),
    /** Sway amplitude range (added to min) */
    amplitudeRange: z.number().min(0).max(0.5).default(0.04),
    /** Phase speed minimum */
    phaseSpeedMin: z.number().min(0.0001).max(0.01).default(0.0005),
    /** Phase speed range */
    phaseSpeedRange: z.number().min(0).max(0.01).default(0.001),
    /** Y-position influence on sway */
    yInfluence: z.number().min(0).max(1).default(0.1),
  }).default({}),

  // Brightness pulsing
  brightness: z.object({
    /** Base brightness minimum */
    baseMin: z.number().min(0).max(1).default(0.8),
    /** Base brightness range */
    baseRange: z.number().min(0).max(1).default(0.4),
    /** Breath effect amplitude */
    breathAmplitude: z.number().min(0).max(0.5).default(0.5),
    /** Breath speed minimum */
    breathSpeedMin: z.number().min(0.0001).max(0.01).default(0.01),
    /** Breath speed range */
    breathSpeedRange: z.number().min(0).max(0.01).default(0.01),
  }).default({}),

  // Color variation
  color: z.object({
    /** Base hue (0-1, where 0.33 is green) */
    baseHue: z.number().min(0).max(1).default(0.36),
    /** Hue shift range (random per character) */
    hueShiftRange: z.number().min(0).max(0.5).default(0.3),
    /** Base saturation */
    baseSaturation: z.number().min(0).max(1).default(0.6),
    /** Life-based saturation addition */
    lifeSaturationBoost: z.number().min(0).max(1).default(0.3),
    /** Base lightness multiplier */
    baseLightness: z.number().min(0).max(1).default(0.25),
    /** Brightness contribution to lightness */
    brightnessLightnessBoost: z.number().min(0).max(1).default(0.35),
    /** Maximum lightness cap */
    maxLightness: z.number().min(0).max(1).default(0.85),
    /** Depth dimming: dim = depthDimBase + depth * depthDimRange */
    depthDimBase: z.number().min(0).max(1).default(0.7),
    depthDimRange: z.number().min(0).max(1).default(0.3),
  }).default({}),

  // Life/fade transitions
  life: z.object({
    /** Life lerp speed (0-1) */
    transitionSpeed: z.number().min(0.001).max(0.1).default(0.01),
    /** Probability of life target change per ms */
    changeChance: z.number().min(0).max(0.001).default(0.0001),
    /** Minimum visibility threshold */
    minVisible: z.number().min(0).max(0.5).default(0.05),
  }).default({}),

  // Character changes
  characterChange: z.object({
    /** Minimum interval between character changes (ms) */
    intervalMin: z.number().min(100).max(20000).default(3000),
    /** Interval range (added to min) */
    intervalRange: z.number().min(0).max(20000).default(8000),
    /** Probability of keeping the same character */
    keepChance: z.number().min(0).max(1).default(0.3),
  }).default({}),

  // Mouse/touch interaction
  interaction: z.object({
    /** Avoidance radius in viewport units */
    avoidanceRadius: z.number().min(0).max(10).default(2.5),
    /** Avoidance strength */
    avoidanceStrength: z.number().min(0).max(5).default(1.2),
  }).default({}),

  // Global wave effect
  wave: z.object({
    /** X-axis wave frequency */
    xFrequency: z.number().min(0).max(2).default(0.5),
    /** X-axis wave time speed */
    xTimeSpeed: z.number().min(0).max(0.001).default(0.0002),
    /** X-axis wave amplitude */
    xAmplitude: z.number().min(0).max(0.1).default(0.02),
    /** Y-axis wave frequency */
    yFrequency: z.number().min(0).max(2).default(0.3),
    /** Y-axis wave time speed */
    yTimeSpeed: z.number().min(0).max(0.001).default(0.00015),
    /** Y-axis wave amplitude */
    yAmplitude: z.number().min(0).max(0.1).default(0.015),
  }).default({}),

  // Ripple effect
  ripple: z.object({
    /** Hue shift multiplier from ripple */
    hueShiftMultiplier: z.number().min(0).max(2).default(0.5),
    /** Saturation boost from ripple */
    saturationBoost: z.number().min(0).max(1).default(0.1),
    /** Lightness boost from ripple */
    lightnessBoost: z.number().min(0).max(1).default(0.4),
  }).default({}),
});

export type MatrixConfig = z.infer<typeof MatrixConfigSchema>;

/**
 * Default configuration - matches the original "perfect" visual
 */
export const defaultMatrixConfig: MatrixConfig = MatrixConfigSchema.parse({});

/**
 * Create a custom configuration with partial overrides
 */
export function createMatrixConfig(overrides: Partial<MatrixConfig>): MatrixConfig {
  return MatrixConfigSchema.parse({
    font: { ...defaultMatrixConfig.font, ...overrides.font },
    character: { ...defaultMatrixConfig.character, ...overrides.character },
    spacing: { ...defaultMatrixConfig.spacing, ...overrides.spacing },
    speed: { ...defaultMatrixConfig.speed, ...overrides.speed },
    sway: { ...defaultMatrixConfig.sway, ...overrides.sway },
    brightness: { ...defaultMatrixConfig.brightness, ...overrides.brightness },
    color: { ...defaultMatrixConfig.color, ...overrides.color },
    life: { ...defaultMatrixConfig.life, ...overrides.life },
    characterChange: { ...defaultMatrixConfig.characterChange, ...overrides.characterChange },
    interaction: { ...defaultMatrixConfig.interaction, ...overrides.interaction },
    wave: { ...defaultMatrixConfig.wave, ...overrides.wave },
    ripple: { ...defaultMatrixConfig.ripple, ...overrides.ripple },
  });
}
