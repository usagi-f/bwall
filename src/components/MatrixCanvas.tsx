import { useEffect, useRef, useCallback } from "react";
import {
  type MatrixChar,
  createMatrixChar,
  updateMatrixChar,
  MATRIX_CHARACTERS,
} from "../effects/MatrixCharacter";
import type { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

interface MatrixCanvasProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

interface Column {
  x: number;
  chars: MatrixChar[];
}

/**
 * High-performance Canvas 2D based Matrix rain effect
 */
export function MatrixCanvas({ pointerPos, rippleManager }: MatrixCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnsRef = useRef<Column[]>([]);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(Date.now());
  const globalTimeRef = useRef<number>(Date.now());

  // Initialize columns
  const initColumns = useCallback((width: number, height: number) => {
    const fontSize = Math.max(10, Math.min(14, Math.floor(width / 120)));
    const columnWidth = fontSize * 0.9;
    const columnCount = Math.ceil(width / columnWidth) + 2;
    const rowHeight = fontSize * 0.85;
    const charCountPerColumn = Math.ceil((height * 2) / rowHeight) + 5;

    const columns: Column[] = [];
    for (let i = 0; i < columnCount; i++) {
      const x = i * columnWidth;
      const chars: MatrixChar[] = [];
      for (let j = 0; j < charCountPerColumn; j++) {
        const startY = j * rowHeight - Math.random() * height * 2;
        chars.push(createMatrixChar(x, startY, i, j));
      }
      columns.push({ x, chars });
    }
    return columns;
  }, []);

  // HSL to RGB conversion
  const hslToRgb = useCallback((h: number, s: number, l: number): string => {
    const hNorm = ((h % 1) + 1) % 1;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((hNorm * 6) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;

    if (hNorm < 1 / 6) { r = c; g = x; }
    else if (hNorm < 2 / 6) { r = x; g = c; }
    else if (hNorm < 3 / 6) { g = c; b = x; }
    else if (hNorm < 4 / 6) { g = x; b = c; }
    else if (hNorm < 5 / 6) { r = x; b = c; }
    else { r = c; b = x; }

    const toInt = (v: number) => Math.round((v + m) * 255);
    return `rgb(${toInt(r)},${toInt(g)},${toInt(b)})`;
  }, []);

  // Main render loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const now = Date.now();
    const deltaTime = Math.min(now - lastTimeRef.current, 50);
    lastTimeRef.current = now;
    globalTimeRef.current = now;

    const width = canvas.width;
    const height = canvas.height;
    const fontSize = Math.max(10, Math.min(14, Math.floor(width / 120)));

    // Clear with slight fade for trail effect
    ctx.fillStyle = "rgba(5, 5, 5, 0.15)";
    ctx.fillRect(0, 0, width, height);

    // Update ripples
    rippleManager.update();

    // Set font once
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Update and render all characters
    for (const column of columnsRef.current) {
      for (let i = 0; i < column.chars.length; i++) {
        const char = column.chars[i];
        if (!char) continue;

        // Update character
        const updated = updateMatrixChar(
          char,
          deltaTime,
          height,
          pointerPos,
          80,
          25,
          globalTimeRef.current
        );
        column.chars[i] = updated;

        // Skip nearly invisible characters
        if (updated.life < 0.08) continue;

        // Calculate normalized position for ripple
        const normalizedX = (updated.x / width) * 2 - 1;
        const normalizedY = -((updated.y / height) * 2 - 1);
        const rippleInfluence = rippleManager.getTotalInfluence({
          x: normalizedX,
          y: normalizedY,
        });

        // Calculate color
        const baseHue = 0.36 + updated.hueShift + rippleInfluence.hueShift * 0.5;
        const saturation = 0.65 + updated.life * 0.25 + rippleInfluence.intensity * 0.1;
        const depthDim = 0.7 + updated.depth * 0.3;
        const lightness = Math.min(
          0.75,
          (0.3 + updated.brightness * 0.35 + rippleInfluence.intensity * 0.3) *
            updated.life *
            depthDim
        );

        const color = hslToRgb(baseHue, saturation, lightness);
        ctx.fillStyle = color;

        // Apply depth-based size scaling
        const scale = 0.7 + updated.depth * 0.4;
        const charX = updated.x + (updated.originalX - column.x);

        // Draw character
        ctx.globalAlpha = updated.life;
        ctx.save();
        ctx.translate(charX, updated.y);
        ctx.scale(scale, scale);
        ctx.fillText(updated.char, 0, 0);
        ctx.restore();
      }
    }

    ctx.globalAlpha = 1;
    animationRef.current = requestAnimationFrame(render);
  }, [pointerPos, rippleManager, hslToRgb]);

  // Handle resize
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx) {
      ctx.scale(dpr, dpr);
    }

    // Reinitialize columns for new size
    columnsRef.current = initColumns(width, height);
  }, [initColumns]);

  // Setup
  useEffect(() => {
    handleResize();
    window.addEventListener("resize", handleResize);

    // Start animation loop
    animationRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [handleResize, render]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full"
      style={{ background: "#050505" }}
    />
  );
}
