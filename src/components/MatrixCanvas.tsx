import { useEffect, useRef, useCallback } from "react";
import { MATRIX_CHARACTERS } from "../effects/MatrixCharacter";
import type { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

interface MatrixCanvasProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

// Exact same structure as the original Three.js version
interface Char {
  x: number;
  y: number;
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

interface Column {
  x: number;
  chars: Char[];
}

// Pre-rendered character atlases
const atlasCache: Map<string, HTMLCanvasElement> = new Map();
let charWidth = 0;
let charHeight = 0;
const CHARS = MATRIX_CHARACTERS;

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hNorm = ((h % 1) + 1) % 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hNorm * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (hNorm < 1/6) { r = c; g = x; }
  else if (hNorm < 2/6) { r = x; g = c; }
  else if (hNorm < 3/6) { g = c; b = x; }
  else if (hNorm < 4/6) { g = x; b = c; }
  else if (hNorm < 5/6) { r = x; b = c; }
  else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function createAtlas(fontSize: number, h: number, s: number, l: number): HTMLCanvasElement {
  const key = `${fontSize}-${h.toFixed(3)}-${s.toFixed(2)}-${l.toFixed(2)}`;
  const cached = atlasCache.get(key);
  if (cached) return cached;

  const atlas = document.createElement("canvas");
  const ctx = atlas.getContext("2d");
  if (!ctx) return atlas;

  charWidth = fontSize;
  charHeight = fontSize * 1.4;
  atlas.width = charWidth * CHARS.length;
  atlas.height = charHeight;

  const [r, g, b] = hslToRgb(h, s, l);
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = `rgb(${r},${g},${b})`;

  for (let i = 0; i < CHARS.length; i++) {
    ctx.fillText(CHARS[i] ?? "", i * charWidth + charWidth / 2, charHeight / 2);
  }

  // Limit cache size
  if (atlasCache.size > 100) {
    const firstKey = atlasCache.keys().next().value;
    if (firstKey) atlasCache.delete(firstKey);
  }

  atlasCache.set(key, atlas);
  return atlas;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function getGlobalWaveOffset(x: number, y: number, time: number): number {
  const wave1 = Math.sin(x * 0.5 + time * 0.0002) * 0.02;
  const wave2 = Math.sin(y * 0.3 + time * 0.00015) * 0.015;
  return wave1 + wave2;
}

function createChar(x: number, startY: number): Char {
  const depth = 0.5 + Math.random() * 0.5;
  return {
    x,
    y: startY,
    char: CHARS[Math.floor(Math.random() * CHARS.length)] ?? "A",
    speed: (0.08 + Math.random() * 0.12) * depth,
    brightness: 0.3 + Math.random() * 0.4,
    baseBrightness: 0.3 + Math.random() * 0.4,
    hueShift: Math.random() * 0.15 - 0.075,
    originalX: x,
    changeTimer: 0,
    changeInterval: 3000 + Math.random() * 8000,
    phase: Math.random() * Math.PI * 2,
    phaseSpeed: 0.0005 + Math.random() * 0.001,
    swayAmplitude: 0.02 + Math.random() * 0.04,
    breathPhase: Math.random() * Math.PI * 2,
    breathSpeed: 0.001 + Math.random() * 0.002,
    life: Math.random(),
    targetLife: Math.random() > 0.3 ? 1 : 0.2,
    depth,
  };
}

export function MatrixCanvas({ pointerPos, rippleManager }: MatrixCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const columnsRef = useRef<Column[]>([]);
  const animationRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(performance.now());
  const globalTimeRef = useRef<number>(performance.now());
  const dimsRef = useRef({ width: 0, height: 0, fontSize: 14, baseCharSize: 0.5 });

  const initColumns = useCallback((width: number, height: number, baseCharSize: number) => {
    // Original spacing: baseCharSize * 2.0 for columns, baseCharSize * 1.8 for rows
    const colSpacing = baseCharSize * 2.0;
    const rowSpacing = baseCharSize * 1.8;
    const colCount = Math.ceil(width / colSpacing) + 2;
    const charCount = Math.ceil((height * 2) / rowSpacing) + 5;

    const columns: Column[] = [];
    for (let c = 0; c < colCount; c++) {
      const colX = c * colSpacing;
      const chars: Char[] = [];
      for (let r = 0; r < charCount; r++) {
        const startY = height / 2 + r * rowSpacing - Math.random() * height * 2;
        chars.push(createChar(colX, startY));
      }
      columns.push({ x: colX, chars });
    }
    return columns;
  }, []);

  const render = useCallback((timestamp: number) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      animationRef.current = requestAnimationFrame(render);
      return;
    }

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const deltaTime = Math.min(timestamp - lastTimeRef.current, 50);
    lastTimeRef.current = timestamp;
    globalTimeRef.current = timestamp;

    const { width, height, fontSize } = dimsRef.current;
    const halfHeight = height / 2;

    // Fade effect for trails
    ctx.fillStyle = "rgba(5, 5, 5, 0.08)";
    ctx.fillRect(0, 0, width, height);

    rippleManager.update();

    // Convert pointer to viewport coordinates (matching Three.js)
    const pointerVpX = pointerPos ? pointerPos.x * (halfHeight * 0.8) : -10000;
    const pointerVpY = pointerPos ? pointerPos.y * halfHeight : -10000;
    const avoidRadius = 2;
    const avoidStrength = 1.5;

    const columns = columnsRef.current;

    for (let c = 0; c < columns.length; c++) {
      const column = columns[c];
      if (!column) continue;

      for (let i = 0; i < column.chars.length; i++) {
        const char = column.chars[i];
        if (!char) continue;

        // Update phases
        char.phase += char.phaseSpeed * deltaTime;
        char.breathPhase += char.breathSpeed * deltaTime;

        // Organic falling with speed variation
        const speedVar = 1 + Math.sin(globalTimeRef.current * 0.0003 + char.phase) * 0.2;
        char.y -= char.speed * deltaTime * 0.008 * speedVar;

        // Gentle horizontal sway
        const swayOffset = Math.sin(char.phase + char.y * 0.1) * char.swayAmplitude;
        const targetX = char.originalX + swayOffset;

        // Breathing brightness
        const breathEffect = Math.sin(char.breathPhase) * 0.15;
        char.brightness = char.baseBrightness + breathEffect;

        // Life transition
        char.life = lerp(char.life, char.targetLife, 0.01);

        // Occasionally change target life
        if (Math.random() < 0.0001 * deltaTime) {
          char.targetLife = Math.random() > 0.2 ? 0.7 + Math.random() * 0.3 : 0.1 + Math.random() * 0.2;
        }

        // Reset if off screen (using viewport coords)
        const vpY = char.y - height / 2;
        if (vpY < -halfHeight - 20) {
          char.y = height / 2 + halfHeight + 10 + Math.random() * 30;
          char.char = CHARS[Math.floor(Math.random() * CHARS.length)] ?? "A";
          char.baseBrightness = 0.3 + Math.random() * 0.4;
          char.targetLife = Math.random() > 0.3 ? 0.8 + Math.random() * 0.2 : 0.2;
          char.life = 0;
        }

        // Character change timer
        char.changeTimer += deltaTime;
        if (char.changeTimer >= char.changeInterval) {
          char.changeTimer = 0;
          char.changeInterval = 3000 + Math.random() * 8000;
          if (Math.random() > 0.3) {
            char.char = CHARS[Math.floor(Math.random() * CHARS.length)] ?? "A";
          }
        }

        // Skip invisible
        if (char.life < 0.05) continue;

        // Mouse avoidance (in viewport coords)
        const vpX = char.x - width / 2;
        const dx = vpX - pointerVpX;
        const dy = vpY - pointerVpY;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (pointerPos && distance < avoidRadius && distance > 0) {
          const normalizedDist = distance / avoidRadius;
          const force = easeInOut(1 - normalizedDist) * avoidStrength;
          const pushX = (dx / distance) * force;
          const pushY = (dy / distance) * force * 0.3;
          char.x = lerp(char.x, width / 2 + char.originalX - width / 2 + pushX + swayOffset, 0.1);
          char.y += pushY * 0.01;
          char.brightness = Math.min(1, char.brightness + force * 0.1);
        } else {
          char.x = lerp(char.x, targetX, 0.03);
        }

        // Ripple influence (normalized coords)
        const normX = (char.x / width) * 2 - 1;
        const normY = -((char.y / height) * 2 - 1);
        const ripple = rippleManager.getTotalInfluence({ x: normX, y: normY });
        const waveOffset = getGlobalWaveOffset(char.x, char.y, globalTimeRef.current);

        // Color calculation (exact same as Three.js version)
        const baseHue = 0.36 + char.hueShift + ripple.hueShift * 0.5 + waveOffset;
        const saturation = 0.6 + char.life * 0.3 + ripple.intensity * 0.1;
        const depthDim = 0.7 + char.depth * 0.3;
        const lightness = Math.min(0.85,
          (0.25 + char.brightness * 0.35 + ripple.intensity * 0.25) * char.life * depthDim
        );

        // Size varies with depth (exact same as Three.js version)
        const scale = 0.6 + char.depth * 0.5;
        const charW = fontSize * scale;
        const charH = charHeight * scale;

        // Get atlas for this color
        const atlas = createAtlas(fontSize, baseHue, saturation, lightness);
        const charIndex = CHARS.indexOf(char.char);
        if (charIndex < 0) continue;

        // Draw
        ctx.globalAlpha = char.life;
        ctx.drawImage(
          atlas,
          charIndex * charWidth, 0, charWidth, charHeight,
          char.x - charW / 2, char.y - charH / 2, charW, charH
        );
      }
    }

    ctx.globalAlpha = 1;
    animationRef.current = requestAnimationFrame(render);
  }, [pointerPos, rippleManager]);

  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Original: baseSize = min(viewport.width, viewport.height) * 0.025
    // Convert to pixels (assuming viewport height ~10 in Three.js units)
    const viewportScale = height / 10;
    const baseCharSize = Math.min(width, height) * 0.025 / viewportScale * height;
    const fontSize = Math.max(12, Math.min(20, baseCharSize));

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, width, height);
    }

    dimsRef.current = { width, height, fontSize, baseCharSize };
    atlasCache.clear();
    columnsRef.current = initColumns(width, height, baseCharSize);
  }, [initColumns]);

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
