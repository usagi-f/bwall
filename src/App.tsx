import { useMemo, useState } from "react";
import { MatrixRain, RippleManager } from "./components/MatrixRain";
import { useInteraction } from "./hooks/useInteraction";
import { useDeviceMotion } from "./hooks/useDeviceMotion";
import type { NormalizedPosition } from "./schemas/interaction";

function App() {
  const [pointerPos, setPointerPos] = useState<NormalizedPosition | null>(null);
  const rippleManager = useMemo(() => new RippleManager(10), []);
  const { gravity, needsPermissionRequest, requestPermission, permissionState } = useDeviceMotion();

  const handlers = useMemo(
    () => ({
      onPointerMove: (position: NormalizedPosition) => {
        setPointerPos(position);
      },
      onPointerLeave: () => {
        setPointerPos(null);
      },
      onClick: (position: NormalizedPosition) => {
        rippleManager.addRipple(position);
      },
    }),
    [rippleManager]
  );

  const { containerRef } = useInteraction(handlers);

  const handleRequestPermission = async () => {
    await requestPermission();
  };

  return (
    <div ref={containerRef} className="w-full h-full bg-[#050505] relative">
      <MatrixRain pointerPos={pointerPos} gravity={gravity} rippleManager={rippleManager} />

      {/* Permission request overlay for iOS */}
      {needsPermissionRequest && permissionState === "prompt" && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 z-10">
          <div className="text-center p-6 max-w-sm">
            <p className="text-green-400 text-lg mb-4">
              端末の傾きに合わせて文字が流れるようにするには、モーションセンサーへのアクセスを許可してください。
            </p>
            <button
              onClick={handleRequestPermission}
              className="px-6 py-3 bg-green-600 hover:bg-green-500 text-white rounded-lg font-medium transition-colors"
            >
              センサーを有効にする
            </button>
            <p className="text-gray-500 text-sm mt-4">
              許可しなくても通常通り動作します
            </p>
            <span className="absolute bottom-2 right-2 text-gray-600 text-xs">
              {__COMMIT_HASH__}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
