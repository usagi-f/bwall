import { useEffect, useRef, useCallback } from "react";
import { MATRIX_CHARACTERS } from "../effects/MatrixCharacter";
import type { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

interface MatrixCanvasProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

// Simplified character structure for performance
interface Char {
  y: number;
  speed: number;
  charIndex: number;
  brightness: number;
  phase: number;
  life: number;
}

interface Column {
  x: number;
  chars: Char[];
}

// Pre-rendered character atlas
let charAtlas: HTMLCanvasElement | null = null;
let charWidth = 0;
let charHeight = 0;
const ATLAS_CHARS = MATRIX_CHARACTERS;

function createCharAtlas(fontSize: number): void {
  charAtlas = document.createElement("canvas");
  const ctx = charAtlas.getContext("2d");
  if (!ctx) return;

  charWidth = fontSize;
  charHeight = fontSize * 1.2;
  charAtlas.width = charWidth * ATLAS_CHARS.length;
  charAtlas.height = charHeight;

  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#00ff00";

  for (let i = 0; i < ATLAS_CHARS.length; i++) {
    ctx.fillText(ATLAS_CHARS[i] ?? "", i * charWidth + charWidth / 2, charHeight / 2);
  }
}

/**
 * High-performance Canvas 2D Matrix rain with texture atlas
 */
export function MatrixCanvas({ pointerPos, rippleManager }: MatrixCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnsRef = useRef<Column[]>([]);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(performance.now());
  const dimensionsRef = useRef({ width: 0, height: 0, fontSize: 12 });

  // Initialize columns with mutable char objects
  const initColumns = useCallback((width: number, height: number, fontSize: number) => {
    const columnWidth = fontSize * 0.7;
    const columnCount = Math.ceil(width / columnWidth) + 2;
    const rowHeight = fontSize * 0.8;
    const charCountPerColumn = Math.ceil(height / rowHeight) + 15;

    const columns: Column[] = [];
    for (let i = 0; i < columnCount; i++) {
      const chars: Char[] = [];
      for (let j = 0; j < charCountPerColumn; j++) {
        chars.push({
          y: j * rowHeight - Math.random() * height * 1.5,
          speed: 0.3 + Math.random() * 0.5,
          charIndex: Math.floor(Math.random() * ATLAS_CHARS.length),
          brightness: 0.3 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          life: Math.random(),
        });
      }
      columns.push({ x: i * columnWidth, chars });
    }
    return columns;
  }, []);

  // Main render loop - optimized
  const render = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas || !charAtlas) {
      animationRef.current = requestAnimationFrame(render);
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const deltaTime = Math.min(timestamp - lastTimeRef.current, 32);
    lastTimeRef.current = timestamp;

    const { width, height, fontSize } = dimensionsRef.current;
    const rowHeight = fontSize * 0.8;

    // Clear with fade effect
    ctx.fillStyle = "rgba(5, 5, 5, 0.12)";
    ctx.fillRect(0, 0, width, height);

    // Update ripples
    rippleManager.update();

    // Get pointer position in screen coords
    const pointerX = pointerPos ? (pointerPos.x + 1) * 0.5 * width : -1000;
    const pointerY = pointerPos ? (1 - pointerPos.y) * 0.5 * height : -1000;
    const avoidRadius = 60;
    const avoidRadiusSq = avoidRadius * avoidRadius;

    // Process columns
    const columns = columnsRef.current;
    const dt = deltaTime * 0.06;

    for (let c = 0; c < columns.length; c++) {
      const column = columns[c];
      if (!column) continue;

      const baseX = column.x;
      const chars = column.chars;

      for (let i = 0; i < chars.length; i++) {
        const char = chars[i];
        if (!char) continue;

        // Update position
        char.y += char.speed * dt;
        char.phase += 0.002 * deltaTime;

        // Reset if off screen
        if (char.y > height + 20) {
          char.y = -20 - Math.random() * 50;
          char.charIndex = Math.floor(Math.random() * ATLAS_CHARS.length);
          char.brightness = 0.3 + Math.random() * 0.5;
          char.life = 0;
        }

        // Update life (fade in)
        if (char.life < 1) {
          char.life = Math.min(1, char.life + 0.02);
        }

        // Occasionally change character
        if (Math.random() < 0.0005 * deltaTime) {
          char.charIndex = Math.floor(Math.random() * ATLAS_CHARS.length);
        }

        // Calculate display position with avoidance
        let displayX = baseX;
        const dx = baseX - pointerX;
        const dy = char.y - pointerY;
        const distSq = dx * dx + dy * dy;

        if (distSq < avoidRadiusSq && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / avoidRadius) * 15;
          displayX += (dx / dist) * force;
        }

        // Skip if not visible
        if (char.y < -20 || char.life < 0.1) continue;

        // Breathing effect
        const breath = Math.sin(char.phase) * 0.1;
        const alpha = char.life * (char.brightness + breath);

        if (alpha < 0.05) continue;

        // Draw character from atlas
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(
          charAtlas,
          char.charIndex * charWidth,
          0,
          charWidth,
          charHeight,
          displayX - charWidth / 2,
          char.y - charHeight / 2,
          charWidth,
          charHeight
        );
      }
    }

    ctx.globalAlpha = 1;
    animationRef.current = requestAnimationFrame(render);
  }, [pointerPos, rippleManager]);

  // Handle resize
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const fontSize = Math.max(10, Math.min(14, Math.floor(width / 100)));

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx) {
      ctx.scale(dpr, dpr);
    }

    dimensionsRef.current = { width, height, fontSize };

    // Recreate atlas if font size changed
    if (!charAtlas || Math.abs(charWidth - fontSize) > 1) {
      createCharAtlas(fontSize);
    }

    columnsRef.current = initColumns(width, height, fontSize);
  }, [initColumns]);

  // Setup
  useEffect(() => {
    handleResize();
    window.addEventListener("resize", handleResize);
    animationRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", handleResize);
      cancelAnimationFrame(animationRef.current);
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
