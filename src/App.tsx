import { useMemo, useState } from "react";
import { MatrixCanvas } from "./components/MatrixCanvas";
import { RippleManager } from "./effects/RippleEffect";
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

  return (
    <div ref={containerRef} className="w-full h-full bg-[#050505]">
      <MatrixCanvas pointerPos={pointerPos} rippleManager={rippleManager} />
    </div>
  );
}

export default App;
