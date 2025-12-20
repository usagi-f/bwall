import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useCallback, useMemo, useRef, useState } from "react";
import type { Group } from "three";
import {
  type MatrixChar,
  createMatrixChar,
  updateMatrixChar,
  getGlobalWaveOffset,
} from "../effects/MatrixCharacter";
import { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

/**
 * Convert HSL to hex color string
 */
function hslToHex(h: number, s: number, l: number): string {
  const hNorm = ((h % 1) + 1) % 1;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hNorm * 6) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;

  if (hNorm < 1 / 6) {
    r = c;
    g = x;
  } else if (hNorm < 2 / 6) {
    r = x;
    g = c;
  } else if (hNorm < 3 / 6) {
    g = c;
    b = x;
  } else if (hNorm < 4 / 6) {
    g = x;
    b = c;
  } else if (hNorm < 5 / 6) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

interface MatrixColumnProps {
  x: number;
  columnIndex: number;
  charCount: number;
  baseCharSize: number;
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
  avoidanceRadius: number;
  avoidanceStrength: number;
  globalTimeRef: React.MutableRefObject<number>;
}

function MatrixColumn({
  x,
  columnIndex,
  charCount,
  baseCharSize,
  pointerPos,
  rippleManager,
  avoidanceRadius,
  avoidanceStrength,
  globalTimeRef,
}: MatrixColumnProps) {
  const { viewport } = useThree();
  const groupRef = useRef<Group>(null);
  const lastTimeRef = useRef(Date.now());

  const [chars, setChars] = useState<MatrixChar[]>(() => {
    const result: MatrixChar[] = [];
    const spacing = baseCharSize * 1.8; // More spacing between characters
    for (let i = 0; i < charCount; i++) {
      const startY = viewport.height / 2 + i * spacing - Math.random() * viewport.height * 2;
      result.push(createMatrixChar(x, startY, columnIndex, i));
    }
    return result;
  });

  useFrame(() => {
    const now = Date.now();
    const deltaTime = Math.min(now - lastTimeRef.current, 50); // Cap delta to prevent jumps
    lastTimeRef.current = now;

    setChars((prevChars) =>
      prevChars.map((char) =>
        updateMatrixChar(
          char,
          deltaTime,
          viewport.height,
          pointerPos,
          avoidanceRadius,
          avoidanceStrength,
          globalTimeRef.current
        )
      )
    );
  });

  return (
    <group ref={groupRef}>
      {chars.map((char, index) => {
        // Skip nearly invisible characters for performance
        if (char.life < 0.05) return null;

        const normalizedPos: NormalizedPosition = {
          x: char.x / (viewport.width / 2),
          y: char.y / (viewport.height / 2),
        };
        const rippleInfluence = rippleManager.getTotalInfluence(normalizedPos);
        const waveOffset = getGlobalWaveOffset(char.x, char.y, globalTimeRef.current);

        // Organic color calculation
        // Base hue around green (0.33) with subtle variations toward cyan (0.5) or yellow-green (0.25)
        const baseHue = 0.36 + char.hueShift + rippleInfluence.hueShift * 0.5 + waveOffset;

        // Saturation varies with life and ripple
        const saturation = 0.6 + char.life * 0.3 + rippleInfluence.intensity * 0.1;

        // Lightness affected by brightness, life, depth, and ripple
        const depthDim = 0.7 + char.depth * 0.3; // Farther = dimmer
        const lightness =
          (0.25 + char.brightness * 0.35 + rippleInfluence.intensity * 0.25) *
          char.life *
          depthDim;

        const color = hslToHex(baseHue, saturation, Math.min(0.85, lightness));

        // Size varies with depth
        const charSize = baseCharSize * (0.6 + char.depth * 0.5);

        // Opacity based on life
        const opacity = char.life;

        return (
          <Text
            key={`${columnIndex}-${index}`}
            position={[char.x, char.y, char.z]}
            fontSize={charSize}
            color={color}
            anchorX="center"
            anchorY="middle"
            fillOpacity={opacity}
            characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
          >
            {char.char}
          </Text>
        );
      })}
    </group>
  );
}

interface MatrixSceneProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

function MatrixScene({ pointerPos, rippleManager }: MatrixSceneProps) {
  const { viewport } = useThree();
  const globalTimeRef = useRef(Date.now());

  const baseCharSize = useMemo(() => {
    // Responsive character size - slightly larger for readability
    const baseSize = Math.min(viewport.width, viewport.height) * 0.025;
    return Math.max(0.35, Math.min(0.9, baseSize));
  }, [viewport.width, viewport.height]);

  const columns = useMemo(() => {
    const spacing = baseCharSize * 2.0; // Wider spacing for organic feel
    const columnCount = Math.ceil(viewport.width / spacing) + 2;
    const startX = -viewport.width / 2 - spacing;

    return Array.from({ length: columnCount }, (_, i) => ({
      x: startX + i * spacing + (Math.random() - 0.5) * spacing * 0.3, // Slight randomness
      index: i,
    }));
  }, [viewport.width, baseCharSize]);

  const charCountPerColumn = useMemo(() => {
    return Math.ceil((viewport.height * 1.5) / (baseCharSize * 1.8)) + 3;
  }, [viewport.height, baseCharSize]);

  // Update global time and ripples
  useFrame(() => {
    globalTimeRef.current = Date.now();
    rippleManager.update();
  });

  return (
    <>
      {columns.map((col) => (
        <MatrixColumn
          key={col.index}
          x={col.x}
          columnIndex={col.index}
          charCount={charCountPerColumn}
          baseCharSize={baseCharSize}
          pointerPos={pointerPos}
          rippleManager={rippleManager}
          avoidanceRadius={2.5}
          avoidanceStrength={1.2}
          globalTimeRef={globalTimeRef}
        />
      ))}
    </>
  );
}

interface MatrixRainProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

export function MatrixRain({ pointerPos, rippleManager }: MatrixRainProps) {
  const handleCreated = useCallback(() => {
    // Canvas is ready
  }, []);

  return (
    <Canvas
      camera={{ position: [0, 0, 10], fov: 75 }}
      onCreated={handleCreated}
      gl={{ antialias: true, alpha: false }}
      style={{ background: "#050505" }}
    >
      <color attach="background" args={["#050505"]} />
      <MatrixScene pointerPos={pointerPos} rippleManager={rippleManager} />
    </Canvas>
  );
}

export { RippleManager };
