import { useEffect, useRef, useCallback } from "react";
import { MATRIX_CHARACTERS } from "../effects/MatrixCharacter";
import type { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

interface MatrixCanvasProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

// Character structure with organic movement
interface Char {
  y: number;
  baseX: number;
  speed: number;
  charIndex: number;
  brightness: number;
  phase: number;
  breathPhase: number;
  swayAmplitude: number;
  life: number;
  depth: number;
  hueShift: number;
}

interface Column {
  x: number;
  chars: Char[];
}

// Pre-rendered character atlases for different hues
const atlasCache: Map<string, HTMLCanvasElement> = new Map();
let baseCharWidth = 0;
let baseCharHeight = 0;
const ATLAS_CHARS = MATRIX_CHARACTERS;

function createCharAtlas(fontSize: number, hue: number, saturation: number): HTMLCanvasElement {
  const key = `${fontSize}-${hue.toFixed(2)}-${saturation.toFixed(2)}`;
  const cached = atlasCache.get(key);
  if (cached) return cached;

  const atlas = document.createElement("canvas");
  const ctx = atlas.getContext("2d");
  if (!ctx) return atlas;

  baseCharWidth = fontSize;
  baseCharHeight = fontSize * 1.2;
  atlas.width = baseCharWidth * ATLAS_CHARS.length;
  atlas.height = baseCharHeight;

  // Convert HSL to RGB
  const h = hue, s = saturation, l = 0.5;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 1/6) { r = c; g = x; }
  else if (h < 2/6) { r = x; g = c; }
  else if (h < 3/6) { g = c; b = x; }
  else if (h < 4/6) { g = x; b = c; }
  else if (h < 5/6) { r = x; b = c; }
  else { r = c; b = x; }

  const ri = Math.round((r + m) * 255);
  const gi = Math.round((g + m) * 255);
  const bi = Math.round((b + m) * 255);

  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = `rgb(${ri},${gi},${bi})`;

  for (let i = 0; i < ATLAS_CHARS.length; i++) {
    ctx.fillText(ATLAS_CHARS[i] ?? "", i * baseCharWidth + baseCharWidth / 2, baseCharHeight / 2);
  }

  atlasCache.set(key, atlas);
  return atlas;
}

// Pre-create common hue atlases
function initAtlases(fontSize: number): void {
  // Green variations
  for (let h = 0.30; h <= 0.45; h += 0.03) {
    createCharAtlas(fontSize, h, 0.8);
  }
}

/**
 * High-performance Canvas 2D Matrix rain with organic movement
 */
export function MatrixCanvas({ pointerPos, rippleManager }: MatrixCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnsRef = useRef<Column[]>([]);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(performance.now());
  const dimensionsRef = useRef({ width: 0, height: 0, fontSize: 12 });

  // Initialize columns with organic properties
  const initColumns = useCallback((width: number, height: number, fontSize: number) => {
    const columnWidth = fontSize * 0.7;
    const columnCount = Math.ceil(width / columnWidth) + 2;
    const rowHeight = fontSize * 0.85;
    const charCountPerColumn = Math.ceil(height / rowHeight) + 15;

    const columns: Column[] = [];
    for (let i = 0; i < columnCount; i++) {
      const chars: Char[] = [];
      for (let j = 0; j < charCountPerColumn; j++) {
        const depth = 0.5 + Math.random() * 0.5;
        chars.push({
          y: j * rowHeight - Math.random() * height * 1.5,
          baseX: 0,
          speed: (0.2 + Math.random() * 0.4) * depth,
          charIndex: Math.floor(Math.random() * ATLAS_CHARS.length),
          brightness: 0.3 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          breathPhase: Math.random() * Math.PI * 2,
          swayAmplitude: 2 + Math.random() * 4,
          life: Math.random(),
          depth,
          hueShift: Math.random() * 0.1 - 0.05,
        });
      }
      columns.push({ x: i * columnWidth, chars });
    }
    return columns;
  }, []);

  // Main render loop
  const render = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      animationRef.current = requestAnimationFrame(render);
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const deltaTime = Math.min(timestamp - lastTimeRef.current, 32);
    lastTimeRef.current = timestamp;

    const { width, height, fontSize } = dimensionsRef.current;

    // Clear with fade effect for trails
    ctx.fillStyle = "rgba(5, 5, 5, 0.1)";
    ctx.fillRect(0, 0, width, height);

    // Update ripples
    rippleManager.update();

    // Get pointer position in screen coords
    const pointerX = pointerPos ? (pointerPos.x + 1) * 0.5 * width : -1000;
    const pointerY = pointerPos ? (1 - pointerPos.y) * 0.5 * height : -1000;
    const avoidRadius = 70;
    const avoidRadiusSq = avoidRadius * avoidRadius;

    const columns = columnsRef.current;
    const dt = deltaTime * 0.05;

    for (let c = 0; c < columns.length; c++) {
      const column = columns[c];
      if (!column) continue;

      const columnX = column.x;
      const chars = column.chars;

      for (let i = 0; i < chars.length; i++) {
        const char = chars[i];
        if (!char) continue;

        // Update phases
        char.phase += 0.0008 * deltaTime;
        char.breathPhase += 0.0015 * deltaTime;

        // Update position with speed variation
        const speedVar = 1 + Math.sin(char.phase) * 0.15;
        char.y += char.speed * dt * speedVar;

        // Organic horizontal sway
        const sway = Math.sin(char.phase + char.y * 0.02) * char.swayAmplitude;
        char.baseX = sway;

        // Reset if off screen
        if (char.y > height + 30) {
          char.y = -30 - Math.random() * 60;
          char.charIndex = Math.floor(Math.random() * ATLAS_CHARS.length);
          char.brightness = 0.3 + Math.random() * 0.5;
          char.life = 0;
        }

        // Update life (fade in)
        if (char.life < 1) {
          char.life = Math.min(1, char.life + 0.015);
        }

        // Occasionally change character
        if (Math.random() < 0.0003 * deltaTime) {
          char.charIndex = Math.floor(Math.random() * ATLAS_CHARS.length);
        }

        // Skip if not visible
        if (char.y < -30 || char.life < 0.08) continue;

        // Calculate display position
        let displayX = columnX + char.baseX;
        const dx = displayX - pointerX;
        const dy = char.y - pointerY;
        const distSq = dx * dx + dy * dy;

        // Mouse avoidance
        if (distSq < avoidRadiusSq && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / avoidRadius) * 18;
          displayX += (dx / dist) * force;
        }

        // Calculate ripple influence
        const normalizedX = (displayX / width) * 2 - 1;
        const normalizedY = -((char.y / height) * 2 - 1);
        const rippleInfluence = rippleManager.getTotalInfluence({
          x: normalizedX,
          y: normalizedY,
        });

        // Breathing effect
        const breath = Math.sin(char.breathPhase) * 0.12;
        const depthDim = 0.6 + char.depth * 0.4;
        const alpha = char.life * (char.brightness + breath) * depthDim;

        if (alpha < 0.04) continue;

        // Calculate hue with ripple effect
        const baseHue = 0.36 + char.hueShift + rippleInfluence.hueShift * 0.4;
        const saturation = 0.7 + rippleInfluence.intensity * 0.2;

        // Get or create atlas for this hue
        const atlas = createCharAtlas(fontSize, baseHue, saturation);

        // Size varies with depth
        const scale = 0.7 + char.depth * 0.35;
        const charW = baseCharWidth * scale;
        const charH = baseCharHeight * scale;

        // Draw character
        ctx.globalAlpha = Math.min(1, alpha + rippleInfluence.intensity * 0.3);
        ctx.drawImage(
          atlas,
          char.charIndex * baseCharWidth,
          0,
          baseCharWidth,
          baseCharHeight,
          displayX - charW / 2,
          char.y - charH / 2,
          charW,
          charH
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

    // Initialize atlases
    atlasCache.clear();
    initAtlases(fontSize);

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
