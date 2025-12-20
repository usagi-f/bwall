import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useCallback, useMemo, useRef, useState, useEffect } from "react";
import type { Group } from "three";
import { type MatrixChar, createMatrixChar, updateMatrixChar } from "../effects/MatrixCharacter";
import { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

interface MatrixColumnProps {
  x: number;
  columnIndex: number;
  charCount: number;
  charSize: number;
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
  avoidanceRadius: number;
  avoidanceStrength: number;
}

function MatrixColumn({
  x,
  columnIndex,
  charCount,
  charSize,
  pointerPos,
  rippleManager,
  avoidanceRadius,
  avoidanceStrength,
}: MatrixColumnProps) {
  const { viewport } = useThree();
  const groupRef = useRef<Group>(null);
  const lastTimeRef = useRef(Date.now());

  const [chars, setChars] = useState<MatrixChar[]>(() => {
    const result: MatrixChar[] = [];
    const spacing = charSize * 1.2;
    for (let i = 0; i < charCount; i++) {
      const startY = viewport.height / 2 + i * spacing - Math.random() * viewport.height * 2;
      result.push(createMatrixChar(x, startY, columnIndex, i));
    }
    return result;
  });

  useFrame(() => {
    const now = Date.now();
    const deltaTime = now - lastTimeRef.current;
    lastTimeRef.current = now;

    setChars((prevChars) =>
      prevChars.map((char) =>
        updateMatrixChar(
          char,
          deltaTime,
          viewport.height,
          pointerPos,
          avoidanceRadius,
          avoidanceStrength
        )
      )
    );
  });

  return (
    <group ref={groupRef}>
      {chars.map((char, index) => {
        const normalizedPos: NormalizedPosition = {
          x: char.x / (viewport.width / 2),
          y: char.y / (viewport.height / 2),
        };
        const rippleInfluence = rippleManager.getTotalInfluence(normalizedPos);

        // Calculate color with hue shift
        const baseHue = 0.35 + char.hueShift + rippleInfluence.hueShift;
        const saturation = 0.9;
        const lightness = 0.4 + char.brightness * 0.3 + rippleInfluence.intensity * 0.3;

        // Convert HSL to hex
        const hslToHex = (h: number, s: number, l: number): string => {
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
        };

        const color = hslToHex(baseHue, saturation, lightness);

        return (
          <Text
            key={`${columnIndex}-${index}`}
            position={[char.x, char.y, char.z]}
            fontSize={charSize}
            color={color}
            anchorX="center"
            anchorY="middle"
            font="/fonts/JetBrainsMono-Bold.woff"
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

  const charSize = useMemo(() => {
    // Responsive character size
    const baseSize = Math.min(viewport.width, viewport.height) * 0.02;
    return Math.max(0.3, Math.min(0.8, baseSize));
  }, [viewport.width, viewport.height]);

  const columns = useMemo(() => {
    const spacing = charSize * 1.5;
    const columnCount = Math.ceil(viewport.width / spacing) + 2;
    const startX = -viewport.width / 2 - spacing;

    return Array.from({ length: columnCount }, (_, i) => ({
      x: startX + i * spacing,
      index: i,
    }));
  }, [viewport.width, charSize]);

  const charCountPerColumn = useMemo(() => {
    return Math.ceil((viewport.height * 2) / (charSize * 1.2)) + 5;
  }, [viewport.height, charSize]);

  // Update ripples
  useFrame(() => {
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
          charSize={charSize}
          pointerPos={pointerPos}
          rippleManager={rippleManager}
          avoidanceRadius={2}
          avoidanceStrength={1.5}
        />
      ))}
    </>
  );
}

interface MatrixRainProps {
  pointerPos: NormalizedPosition | null;
  onRippleAdd?: (position: NormalizedPosition) => void;
}

export function MatrixRain({ pointerPos, onRippleAdd }: MatrixRainProps) {
  const rippleManager = useMemo(() => new RippleManager(10), []);

  // Expose addRipple through callback
  useEffect(() => {
    if (onRippleAdd) {
      // This is a workaround to pass the rippleManager's addRipple function
      // The actual click handling is done in the parent component
    }
  }, [onRippleAdd]);

  const handleCreated = useCallback(() => {
    // Canvas is ready
  }, []);

  return (
    <Canvas
      camera={{ position: [0, 0, 10], fov: 75 }}
      onCreated={handleCreated}
      gl={{ antialias: true, alpha: false }}
      style={{ background: "#0d0d0d" }}
    >
      <color attach="background" args={["#0d0d0d"]} />
      <MatrixScene pointerPos={pointerPos} rippleManager={rippleManager} />
    </Canvas>
  );
}

export { RippleManager };
