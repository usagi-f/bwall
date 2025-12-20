import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { useCallback, useMemo, useRef, memo } from "react";
import type { Group } from "three";
import * as THREE from "three";
import {
  type MatrixChar,
  createMatrixChar,
  updateMatrixChar,
  getGlobalWaveOffset,
} from "../effects/MatrixCharacter";
import { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

/**
 * Convert HSL to Three.js Color
 */
function hslToColor(h: number, s: number, l: number, target: THREE.Color): void {
  const hNorm = ((h % 1) + 1) % 1;
  target.setHSL(hNorm, s, l);
}

interface CharTextProps {
  charRef: React.RefObject<THREE.Mesh>;
  initialChar: string;
  charSize: number;
}

// Memoized Text component to prevent unnecessary re-renders
const CharText = memo(function CharText({ charRef, initialChar, charSize }: CharTextProps) {
  return (
    <Text
      ref={charRef as React.RefObject<THREE.Mesh>}
      fontSize={charSize}
      anchorX="center"
      anchorY="middle"
      characters="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    >
      {initialChar}
    </Text>
  );
});

interface MatrixColumnProps {
  x: number;
  columnIndex: number;
  charCount: number;
  baseCharSize: number;
  pointerPosRef: React.RefObject<NormalizedPosition | null>;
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
  pointerPosRef,
  rippleManager,
  avoidanceRadius,
  avoidanceStrength,
  globalTimeRef,
}: MatrixColumnProps) {
  const { viewport } = useThree();
  const groupRef = useRef<Group>(null);
  const lastTimeRef = useRef(Date.now());

  // Store char data in ref to avoid React re-renders
  const charsRef = useRef<MatrixChar[]>([]);
  const textRefsRef = useRef<React.RefObject<THREE.Mesh>[]>([]);
  const colorRef = useRef(new THREE.Color());

  // Initialize chars only once
  const initialData = useMemo(() => {
    const chars: MatrixChar[] = [];
    const refs: React.RefObject<THREE.Mesh>[] = [];
    const spacing = baseCharSize * 1.8;

    for (let i = 0; i < charCount; i++) {
      const startY = viewport.height / 2 + i * spacing - Math.random() * viewport.height * 2;
      chars.push(createMatrixChar(x, startY, columnIndex, i));
      refs.push({ current: null } as React.RefObject<THREE.Mesh>);
    }

    charsRef.current = chars;
    textRefsRef.current = refs;

    return { chars, refs };
  }, [x, columnIndex, charCount, baseCharSize, viewport.height]);

  // Update chars in useFrame without React state updates
  useFrame(() => {
    const now = Date.now();
    const deltaTime = Math.min(now - lastTimeRef.current, 50);
    lastTimeRef.current = now;

    const pointerPos = pointerPosRef.current;
    const chars = charsRef.current;
    const textRefs = textRefsRef.current;

    for (let i = 0; i < chars.length; i++) {
      const char = chars[i];
      if (!char) continue;

      // Update char data in place
      const updated = updateMatrixChar(
        char,
        deltaTime,
        viewport.height,
        pointerPos,
        avoidanceRadius,
        avoidanceStrength,
        globalTimeRef.current
      );
      chars[i] = updated;

      // Update Three.js object directly
      const textRef = textRefs[i];
      const mesh = textRef?.current;
      if (!mesh) continue;

      // Update visibility
      if (updated.life < 0.05) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;

      // Update position
      mesh.position.set(updated.x, updated.y, updated.z);

      // Calculate color
      const normalizedPos: NormalizedPosition = {
        x: updated.x / (viewport.width / 2),
        y: updated.y / (viewport.height / 2),
      };
      const rippleInfluence = rippleManager.getTotalInfluence(normalizedPos);
      const waveOffset = getGlobalWaveOffset(updated.x, updated.y, globalTimeRef.current);

      const baseHue = 0.36 + updated.hueShift + rippleInfluence.hueShift * 0.5 + waveOffset;
      const saturation = 0.6 + updated.life * 0.3 + rippleInfluence.intensity * 0.1;
      const depthDim = 0.7 + updated.depth * 0.3;
      const lightness = Math.min(0.85,
        (0.25 + updated.brightness * 0.35 + rippleInfluence.intensity * 0.25) *
        updated.life * depthDim
      );

      // Update material color and opacity
      hslToColor(baseHue, saturation, lightness, colorRef.current);

      const material = mesh.material as THREE.MeshBasicMaterial;
      if (material && material.color) {
        material.color.copy(colorRef.current);
        material.opacity = updated.life;
        material.transparent = true;
      }

      // Update scale based on depth
      const scale = 0.6 + updated.depth * 0.5;
      mesh.scale.setScalar(scale);
    }
  });

  return (
    <group ref={groupRef}>
      {initialData.refs.map((ref, index) => {
        const char = initialData.chars[index];
        if (!char) return null;

        return (
          <CharText
            key={`${columnIndex}-${index}`}
            charRef={ref}
            initialChar={char.char}
            charSize={baseCharSize}
          />
        );
      })}
    </group>
  );
}

// Memoize MatrixColumn to prevent re-renders when parent updates
const MemoizedMatrixColumn = memo(MatrixColumn);

interface MatrixSceneProps {
  pointerPosRef: React.RefObject<NormalizedPosition | null>;
  rippleManager: RippleManager;
}

function MatrixScene({ pointerPosRef, rippleManager }: MatrixSceneProps) {
  const { viewport } = useThree();
  const globalTimeRef = useRef(Date.now());

  const baseCharSize = useMemo(() => {
    const baseSize = Math.min(viewport.width, viewport.height) * 0.025;
    return Math.max(0.35, Math.min(0.9, baseSize));
  }, [viewport.width, viewport.height]);

  const columns = useMemo(() => {
    const spacing = baseCharSize * 2.0;
    const columnCount = Math.ceil(viewport.width / spacing) + 2;
    const startX = -viewport.width / 2 - spacing;

    return Array.from({ length: columnCount }, (_, i) => ({
      x: startX + i * spacing + (Math.random() - 0.5) * spacing * 0.3,
      index: i,
    }));
  }, [viewport.width, baseCharSize]);

  const charCountPerColumn = useMemo(() => {
    return Math.ceil((viewport.height * 1.5) / (baseCharSize * 1.8)) + 3;
  }, [viewport.height, baseCharSize]);

  useFrame(() => {
    globalTimeRef.current = Date.now();
    rippleManager.update();
  });

  return (
    <>
      {columns.map((col) => (
        <MemoizedMatrixColumn
          key={col.index}
          x={col.x}
          columnIndex={col.index}
          charCount={charCountPerColumn}
          baseCharSize={baseCharSize}
          pointerPosRef={pointerPosRef}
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
  // Use ref to pass pointer position without causing re-renders
  const pointerPosRef = useRef<NormalizedPosition | null>(pointerPos);
  pointerPosRef.current = pointerPos;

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
      <MatrixScene pointerPosRef={pointerPosRef} rippleManager={rippleManager} />
    </Canvas>
  );
}

export { RippleManager };
