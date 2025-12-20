import { Canvas, useFrame, useThree, extend } from "@react-three/fiber";
import { useCallback, useMemo, useRef, useEffect } from "react";
import * as THREE from "three";
import {
  type MatrixChar,
  createMatrixChar,
  updateMatrixChar,
  getGlobalWaveOffset,
  MATRIX_CHARACTERS,
} from "../effects/MatrixCharacter";
import { RippleManager } from "../effects/RippleEffect";
import type { NormalizedPosition } from "../schemas/interaction";

// Create character texture atlas
function createCharacterAtlas(): { texture: THREE.CanvasTexture; charUVs: Map<string, number> } {
  const canvas = document.createElement("canvas");
  const size = 512;
  const cols = 6;
  const rows = 6;
  const cellSize = size / cols;

  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Failed to get 2d context");

  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, size, size);

  const fontSize = cellSize * 0.8;
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";

  const charUVs = new Map<string, number>();

  for (let i = 0; i < MATRIX_CHARACTERS.length; i++) {
    const char = MATRIX_CHARACTERS[i];
    if (!char) continue;

    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = col * cellSize + cellSize / 2;
    const y = row * cellSize + cellSize / 2;

    ctx.fillText(char, x, y);
    charUVs.set(char, i);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;

  return { texture, charUVs };
}

// Custom shader material for instanced characters
const vertexShader = `
  attribute vec3 instanceColor;
  attribute float instanceOpacity;
  attribute float instanceCharIndex;
  attribute float instanceScale;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vOpacity;
  varying float vCharIndex;

  void main() {
    vUv = uv;
    vColor = instanceColor;
    vOpacity = instanceOpacity;
    vCharIndex = instanceCharIndex;

    vec3 pos = position * instanceScale;
    vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform sampler2D charAtlas;
  uniform float atlasSize;

  varying vec2 vUv;
  varying vec3 vColor;
  varying float vOpacity;
  varying float vCharIndex;

  void main() {
    float cols = 6.0;
    float index = floor(vCharIndex);
    float col = mod(index, cols);
    float row = floor(index / cols);

    vec2 cellSize = vec2(1.0 / cols);
    vec2 atlasUv = vec2(col, row) * cellSize + vUv * cellSize;
    atlasUv.y = 1.0 - atlasUv.y; // Flip Y

    vec4 texColor = texture2D(charAtlas, atlasUv);
    float alpha = texColor.r * vOpacity;

    if (alpha < 0.01) discard;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

interface MatrixInstancesProps {
  pointerPosRef: React.RefObject<NormalizedPosition | null>;
  rippleManager: RippleManager;
}

function MatrixInstances({ pointerPosRef, rippleManager }: MatrixInstancesProps) {
  const { viewport } = useThree();
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const lastTimeRef = useRef(Date.now());
  const globalTimeRef = useRef(Date.now());

  // Create atlas once
  const { texture, charUVs } = useMemo(() => createCharacterAtlas(), []);

  // Calculate layout
  const { chars, instanceCount, baseCharSize } = useMemo(() => {
    const baseSize = Math.min(viewport.width, viewport.height) * 0.025;
    const charSize = Math.max(0.35, Math.min(0.9, baseSize));

    const colSpacing = charSize * 2.0;
    const rowSpacing = charSize * 1.8;
    const columnCount = Math.ceil(viewport.width / colSpacing) + 2;
    const charCountPerColumn = Math.ceil((viewport.height * 1.5) / rowSpacing) + 3;

    const startX = -viewport.width / 2 - colSpacing;
    const allChars: MatrixChar[] = [];

    for (let c = 0; c < columnCount; c++) {
      const colX = startX + c * colSpacing + (Math.random() - 0.5) * colSpacing * 0.3;
      for (let r = 0; r < charCountPerColumn; r++) {
        const startY = viewport.height / 2 + r * rowSpacing - Math.random() * viewport.height * 2;
        allChars.push(createMatrixChar(colX, startY, c, r));
      }
    }

    return { chars: allChars, instanceCount: allChars.length, baseCharSize: charSize };
  }, [viewport.width, viewport.height]);

  // Store chars in ref for mutation
  const charsRef = useRef(chars);
  charsRef.current = chars;

  // Create instanced attributes
  const { colorArray, opacityArray, charIndexArray, scaleArray, dummy } = useMemo(() => {
    return {
      colorArray: new Float32Array(instanceCount * 3),
      opacityArray: new Float32Array(instanceCount),
      charIndexArray: new Float32Array(instanceCount),
      scaleArray: new Float32Array(instanceCount),
      dummy: new THREE.Object3D(),
    };
  }, [instanceCount]);

  // Create geometry and material
  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(baseCharSize, baseCharSize * 1.2);
    geo.setAttribute("instanceColor", new THREE.InstancedBufferAttribute(colorArray, 3));
    geo.setAttribute("instanceOpacity", new THREE.InstancedBufferAttribute(opacityArray, 1));
    geo.setAttribute("instanceCharIndex", new THREE.InstancedBufferAttribute(charIndexArray, 1));
    geo.setAttribute("instanceScale", new THREE.InstancedBufferAttribute(scaleArray, 1));
    return geo;
  }, [baseCharSize, colorArray, opacityArray, charIndexArray, scaleArray]);

  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        charAtlas: { value: texture },
        atlasSize: { value: 6.0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }, [texture]);

  // Initialize instance matrices
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    for (let i = 0; i < instanceCount; i++) {
      const char = charsRef.current[i];
      if (!char) continue;

      dummy.position.set(char.x, char.y, char.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const charIndex = charUVs.get(char.char) ?? 0;
      charIndexArray[i] = charIndex;
      scaleArray[i] = 0.6 + char.depth * 0.5;
    }

    mesh.instanceMatrix.needsUpdate = true;
    (geometry.attributes.instanceCharIndex as THREE.BufferAttribute).needsUpdate = true;
    (geometry.attributes.instanceScale as THREE.BufferAttribute).needsUpdate = true;
  }, [instanceCount, charUVs, dummy, geometry, charIndexArray, scaleArray]);

  // Update loop
  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const now = Date.now();
    const deltaTime = Math.min(now - lastTimeRef.current, 50);
    lastTimeRef.current = now;
    globalTimeRef.current = now;

    const pointerPos = pointerPosRef.current;
    rippleManager.update();

    const colorAttr = geometry.attributes.instanceColor as THREE.BufferAttribute;
    const opacityAttr = geometry.attributes.instanceOpacity as THREE.BufferAttribute;
    const charIndexAttr = geometry.attributes.instanceCharIndex as THREE.BufferAttribute;
    const scaleAttr = geometry.attributes.instanceScale as THREE.BufferAttribute;

    const tempColor = new THREE.Color();

    for (let i = 0; i < charsRef.current.length; i++) {
      const char = charsRef.current[i];
      if (!char) continue;

      // Update char
      const updated = updateMatrixChar(
        char,
        deltaTime,
        viewport.height,
        pointerPos,
        2.5,
        1.2,
        globalTimeRef.current
      );
      charsRef.current[i] = updated;

      // Update matrix (position)
      dummy.position.set(updated.x, updated.y, updated.z);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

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

      tempColor.setHSL(((baseHue % 1) + 1) % 1, saturation, lightness);

      const idx3 = i * 3;
      colorArray[idx3] = tempColor.r;
      colorArray[idx3 + 1] = tempColor.g;
      colorArray[idx3 + 2] = tempColor.b;

      opacityArray[i] = updated.life < 0.05 ? 0 : updated.life;

      // Update char index if changed
      const newCharIndex = charUVs.get(updated.char) ?? 0;
      charIndexArray[i] = newCharIndex;

      // Update scale
      scaleArray[i] = 0.6 + updated.depth * 0.5;
    }

    mesh.instanceMatrix.needsUpdate = true;
    colorAttr.needsUpdate = true;
    opacityAttr.needsUpdate = true;
    charIndexAttr.needsUpdate = true;
    scaleAttr.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, material, instanceCount]}
      frustumCulled={false}
    />
  );
}

interface MatrixRainProps {
  pointerPos: NormalizedPosition | null;
  rippleManager: RippleManager;
}

export function MatrixRain({ pointerPos, rippleManager }: MatrixRainProps) {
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
      <MatrixInstances pointerPosRef={pointerPosRef} rippleManager={rippleManager} />
    </Canvas>
  );
}

export { RippleManager };
