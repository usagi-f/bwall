import { describe, expect, it } from "vitest";
import {
  parsePointerPosition,
  parseNormalizedPosition,
  screenToNormalized,
  PointerPositionSchema,
  NormalizedPositionSchema,
  AnimationConfigSchema,
  RippleConfigSchema,
} from "../schemas/interaction";

describe("Interaction Schemas", () => {
  describe("PointerPositionSchema", () => {
    it("should validate valid pointer position", () => {
      const result = PointerPositionSchema.safeParse({
        x: 100,
        y: 200,
        timestamp: Date.now(),
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid x coordinate", () => {
      const result = PointerPositionSchema.safeParse({
        x: Number.POSITIVE_INFINITY,
        y: 200,
        timestamp: Date.now(),
      });
      expect(result.success).toBe(false);
    });

    it("should reject negative timestamp", () => {
      const result = PointerPositionSchema.safeParse({
        x: 100,
        y: 200,
        timestamp: -1,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("NormalizedPositionSchema", () => {
    it("should validate position in valid range", () => {
      const result = NormalizedPositionSchema.safeParse({
        x: 0.5,
        y: -0.5,
      });
      expect(result.success).toBe(true);
    });

    it("should validate edge values", () => {
      const result = NormalizedPositionSchema.safeParse({
        x: 1,
        y: -1,
      });
      expect(result.success).toBe(true);
    });

    it("should reject out of range values", () => {
      const result = NormalizedPositionSchema.safeParse({
        x: 1.5,
        y: 0,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("AnimationConfigSchema", () => {
    it("should apply default values", () => {
      const result = AnimationConfigSchema.parse({});
      expect(result.speed).toBe(1);
      expect(result.density).toBe(1);
      expect(result.characterSize).toBe(16);
      expect(result.avoidanceRadius).toBe(100);
      expect(result.avoidanceStrength).toBe(30);
    });

    it("should validate custom values", () => {
      const result = AnimationConfigSchema.safeParse({
        speed: 2,
        density: 1.5,
        characterSize: 24,
        avoidanceRadius: 150,
        avoidanceStrength: 50,
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid speed", () => {
      const result = AnimationConfigSchema.safeParse({
        speed: 0,
      });
      expect(result.success).toBe(false);
    });
  });

  describe("RippleConfigSchema", () => {
    it("should apply default values", () => {
      const result = RippleConfigSchema.parse({
        origin: { x: 0, y: 0 },
        startTime: Date.now(),
      });
      expect(result.duration).toBe(2000);
      expect(result.maxRadius).toBe(2);
      expect(result.color).toBe("#00ff41");
    });

    it("should validate custom color", () => {
      const result = RippleConfigSchema.safeParse({
        origin: { x: 0, y: 0 },
        startTime: Date.now(),
        color: "#ff0000",
      });
      expect(result.success).toBe(true);
    });

    it("should reject invalid color format", () => {
      const result = RippleConfigSchema.safeParse({
        origin: { x: 0, y: 0 },
        startTime: Date.now(),
        color: "red",
      });
      expect(result.success).toBe(false);
    });
  });
});

describe("Interaction Utilities", () => {
  describe("parsePointerPosition", () => {
    it("should create valid pointer position", () => {
      const result = parsePointerPosition(100, 200);
      expect(result.x).toBe(100);
      expect(result.y).toBe(200);
      expect(result.timestamp).toBeDefined();
    });

    it("should use provided timestamp", () => {
      const timestamp = 1234567890;
      const result = parsePointerPosition(100, 200, timestamp);
      expect(result.timestamp).toBe(timestamp);
    });
  });

  describe("parseNormalizedPosition", () => {
    it("should clamp values to valid range", () => {
      const result = parseNormalizedPosition(2, -2);
      expect(result.x).toBe(1);
      expect(result.y).toBe(-1);
    });

    it("should preserve valid values", () => {
      const result = parseNormalizedPosition(0.5, -0.5);
      expect(result.x).toBe(0.5);
      expect(result.y).toBe(-0.5);
    });
  });

  describe("screenToNormalized", () => {
    it("should convert center to origin", () => {
      const result = screenToNormalized(500, 300, 1000, 600);
      expect(result.x).toBeCloseTo(0);
      expect(result.y).toBeCloseTo(0);
    });

    it("should convert top-left to (-1, 1)", () => {
      const result = screenToNormalized(0, 0, 1000, 600);
      expect(result.x).toBeCloseTo(-1);
      expect(result.y).toBeCloseTo(1);
    });

    it("should convert bottom-right to (1, -1)", () => {
      const result = screenToNormalized(1000, 600, 1000, 600);
      expect(result.x).toBeCloseTo(1);
      expect(result.y).toBeCloseTo(-1);
    });
  });
});
