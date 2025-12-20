import { useCallback, useMemo, useState } from "react";
import { MatrixRain, RippleManager } from "./components/MatrixRain";
import { useInteraction } from "./hooks/useInteraction";
import type { NormalizedPosition } from "./schemas/interaction";

function App() {
  const [pointerPos, setPointerPos] = useState<NormalizedPosition | null>(null);
  const rippleManager = useMemo(() => new RippleManager(10), []);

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

  const handleRippleAdd = useCallback(
    (position: NormalizedPosition) => {
      rippleManager.addRipple(position);
    },
    [rippleManager]
  );

  return (
    <div ref={containerRef} className="w-full h-full bg-matrix-black">
      <MatrixRain pointerPos={pointerPos} onRippleAdd={handleRippleAdd} />
    </div>
  );
}

export default App;
