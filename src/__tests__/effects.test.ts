import { describe, expect, it, beforeEach } from "vitest";
import {
  MATRIX_CHARACTERS,
  getRandomCharacter,
  createMatrixChar,
  updateMatrixChar,
  getGlobalWaveOffset,
} from "../effects/MatrixCharacter";
import {
  createRipple,
  updateRipple,
  getRippleInfluence,
  RippleManager,
} from "../effects/RippleEffect";

describe("MatrixCharacter", () => {
  describe("MATRIX_CHARACTERS", () => {
    it("should contain only alphanumeric characters", () => {
      expect(MATRIX_CHARACTERS).toMatch(/^[A-Z0-9]+$/);
    });

    it("should contain uppercase letters A-Z", () => {
      for (let i = 65; i <= 90; i++) {
        expect(MATRIX_CHARACTERS).toContain(String.fromCharCode(i));
      }
    });

    it("should contain digits 0-9", () => {
      for (let i = 0; i <= 9; i++) {
        expect(MATRIX_CHARACTERS).toContain(String(i));
      }
    });
  });

  describe("getRandomCharacter", () => {
    it("should return a character from the character set", () => {
      for (let i = 0; i < 100; i++) {
        const char = getRandomCharacter();
        expect(MATRIX_CHARACTERS).toContain(char);
      }
    });

    it("should return a single character", () => {
      const char = getRandomCharacter();
      expect(char.length).toBe(1);
    });
  });

  describe("createMatrixChar", () => {
    it("should create a character with correct x position", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      expect(char.x).toBe(100);
      expect(char.originalX).toBe(100);
    });

    it("should create a character with correct y position", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      expect(char.y).toBe(50);
    });

    it("should have valid speed range", () => {
      // Test multiple times due to randomness
      for (let i = 0; i < 50; i++) {
        const char = createMatrixChar(100, 50, 0, 0);
        expect(char.speed).toBeGreaterThan(0);
        expect(char.speed).toBeLessThanOrEqual(0.2); // (0.08 + 0.12) * 1.0
      }
    });

    it("should have valid brightness", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      expect(char.brightness).toBeGreaterThanOrEqual(0.3);
      expect(char.brightness).toBeLessThanOrEqual(0.7);
    });

    it("should have organic movement properties", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      expect(char.phase).toBeGreaterThanOrEqual(0);
      expect(char.phase).toBeLessThanOrEqual(Math.PI * 2);
      expect(char.swayAmplitude).toBeGreaterThan(0);
      expect(char.life).toBeGreaterThanOrEqual(0);
      expect(char.life).toBeLessThanOrEqual(1);
      expect(char.depth).toBeGreaterThanOrEqual(0.5);
      expect(char.depth).toBeLessThanOrEqual(1);
    });
  });

  describe("updateMatrixChar", () => {
    const globalTime = Date.now();

    it("should move character downward", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      const updated = updateMatrixChar(char, 100, 600, null, 100, 30, globalTime);
      expect(updated.y).toBeLessThan(char.y);
    });

    it("should reset character when off screen", () => {
      const char = createMatrixChar(100, -400, 0, 0);
      const updated = updateMatrixChar(char, 100, 600, null, 100, 30, globalTime);
      expect(updated.y).toBeGreaterThan(char.y);
    });

    it("should update breathing phase", () => {
      const char = createMatrixChar(100, 50, 0, 0);
      const updated = updateMatrixChar(char, 100, 600, null, 100, 30, globalTime);
      expect(updated.breathPhase).not.toBe(char.breathPhase);
    });

    it("should apply avoidance when near pointer", () => {
      const char = createMatrixChar(0, 0, 0, 0);
      const pointerPos = { x: 0.01, y: 0.01 };
      const updated = updateMatrixChar(char, 100, 600, pointerPos, 100, 30, globalTime);
      // Character should move away from pointer or have sway applied
      expect(updated.x !== char.x || updated.brightness !== char.brightness).toBe(true);
    });

    it("should gradually transition life toward targetLife", () => {
      const char = { ...createMatrixChar(100, 50, 0, 0), life: 0, targetLife: 1 };
      const updated = updateMatrixChar(char, 100, 600, null, 100, 30, globalTime);
      expect(updated.life).toBeGreaterThan(char.life);
    });
  });

  describe("getGlobalWaveOffset", () => {
    it("should return a number", () => {
      const offset = getGlobalWaveOffset(100, 200, Date.now());
      expect(typeof offset).toBe("number");
    });

    it("should vary with position", () => {
      const time = Date.now();
      const offset1 = getGlobalWaveOffset(0, 0, time);
      const offset2 = getGlobalWaveOffset(100, 100, time);
      expect(offset1).not.toBe(offset2);
    });

    it("should return small values", () => {
      const offset = getGlobalWaveOffset(100, 200, Date.now());
      expect(Math.abs(offset)).toBeLessThan(0.1);
    });
  });
});

describe("RippleEffect", () => {
  describe("createRipple", () => {
    it("should create a ripple at the given position", () => {
      const ripple = createRipple({ x: 0.5, y: -0.5 });
      expect(ripple.config.origin.x).toBe(0.5);
      expect(ripple.config.origin.y).toBe(-0.5);
    });

    it("should initialize with zero radius", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      expect(ripple.currentRadius).toBe(0);
    });

    it("should initialize with full opacity", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      expect(ripple.opacity).toBe(1);
    });

    it("should have unique ids", () => {
      const ripple1 = createRipple({ x: 0, y: 0 });
      const ripple2 = createRipple({ x: 0, y: 0 });
      expect(ripple1.id).not.toBe(ripple2.id);
    });
  });

  describe("updateRipple", () => {
    it("should expand radius over time", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      const updated = updateRipple(ripple, ripple.config.startTime + 500);
      expect(updated).not.toBeNull();
      expect(updated!.currentRadius).toBeGreaterThan(0);
    });

    it("should decrease opacity over time", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      const updated = updateRipple(ripple, ripple.config.startTime + 500);
      expect(updated).not.toBeNull();
      expect(updated!.opacity).toBeLessThan(1);
    });

    it("should return null when duration exceeded", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      const updated = updateRipple(ripple, ripple.config.startTime + 3000);
      expect(updated).toBeNull();
    });
  });

  describe("getRippleInfluence", () => {
    it("should have zero influence at distance", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      ripple.currentRadius = 0.5;
      const influence = getRippleInfluence(ripple, { x: 1, y: 1 });
      expect(influence.intensity).toBe(0);
    });

    it("should have influence near the ring", () => {
      const ripple = createRipple({ x: 0, y: 0 });
      ripple.currentRadius = 0.5;
      ripple.opacity = 1;
      const influence = getRippleInfluence(ripple, { x: 0.5, y: 0 });
      expect(influence.intensity).toBeGreaterThan(0);
    });
  });

  describe("RippleManager", () => {
    let manager: RippleManager;

    beforeEach(() => {
      manager = new RippleManager(5);
    });

    it("should add ripples", () => {
      manager.addRipple({ x: 0, y: 0 });
      expect(manager.getRipples()).toHaveLength(1);
    });

    it("should limit maximum ripples", () => {
      for (let i = 0; i < 10; i++) {
        manager.addRipple({ x: 0, y: 0 });
      }
      expect(manager.getRipples().length).toBeLessThanOrEqual(5);
    });

    it("should remove expired ripples on update", async () => {
      manager.addRipple({ x: 0, y: 0 });
      // Wait for ripple to expire
      await new Promise((resolve) => setTimeout(resolve, 2100));
      manager.update();
      expect(manager.getRipples()).toHaveLength(0);
    });

    it("should calculate total influence", () => {
      manager.addRipple({ x: 0, y: 0 });
      const influence = manager.getTotalInfluence({ x: 0, y: 0 });
      expect(influence).toHaveProperty("intensity");
      expect(influence).toHaveProperty("hueShift");
    });
  });
});
