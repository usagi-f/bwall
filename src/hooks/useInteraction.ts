import { useCallback, useEffect, useRef, useState } from "react";
import {
  type NormalizedPosition,
  type PointerPosition,
  parsePointerPosition,
  screenToNormalized,
} from "../schemas/interaction";

export interface InteractionState {
  pointerPosition: NormalizedPosition | null;
  isPointerActive: boolean;
}

export interface InteractionHandlers {
  onPointerMove: (position: NormalizedPosition) => void;
  onPointerLeave: () => void;
  onClick: (position: NormalizedPosition) => void;
}

/**
 * Hook for handling mouse and touch interactions
 */
export function useInteraction(handlers: InteractionHandlers) {
  const [state, setState] = useState<InteractionState>({
    pointerPosition: null,
    isPointerActive: false,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const lastPointerRef = useRef<PointerPosition | null>(null);

  const updatePointerPosition = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const position = parsePointerPosition(clientX - rect.left, clientY - rect.top);
      const normalized = screenToNormalized(position.x, position.y, rect.width, rect.height);

      lastPointerRef.current = position;
      setState((prev) => ({
        ...prev,
        pointerPosition: normalized,
        isPointerActive: true,
      }));
      handlers.onPointerMove(normalized);
    },
    [handlers]
  );

  const handleClick = useCallback(
    (clientX: number, clientY: number) => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const position = parsePointerPosition(clientX - rect.left, clientY - rect.top);
      const normalized = screenToNormalized(position.x, position.y, rect.width, rect.height);

      handlers.onClick(normalized);
    },
    [handlers]
  );

  const handlePointerLeave = useCallback(() => {
    setState((prev) => ({
      ...prev,
      pointerPosition: null,
      isPointerActive: false,
    }));
    handlers.onPointerLeave();
  }, [handlers]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Mouse events
    const onMouseMove = (e: MouseEvent) => {
      updatePointerPosition(e.clientX, e.clientY);
    };

    const onMouseLeave = () => {
      handlePointerLeave();
    };

    const onMouseClick = (e: MouseEvent) => {
      handleClick(e.clientX, e.clientY);
    };

    // Touch events
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        if (touch) {
          updatePointerPosition(touch.clientX, touch.clientY);
        }
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      e.preventDefault();
      if (e.touches.length > 0) {
        const touch = e.touches[0];
        if (touch) {
          updatePointerPosition(touch.clientX, touch.clientY);
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      // Trigger click on tap
      if (lastPointerRef.current && e.changedTouches.length > 0) {
        const touch = e.changedTouches[0];
        if (touch) {
          handleClick(touch.clientX, touch.clientY);
        }
      }
      handlePointerLeave();
    };

    container.addEventListener("mousemove", onMouseMove);
    container.addEventListener("mouseleave", onMouseLeave);
    container.addEventListener("click", onMouseClick);
    container.addEventListener("touchstart", onTouchStart, { passive: true });
    container.addEventListener("touchmove", onTouchMove, { passive: false });
    container.addEventListener("touchend", onTouchEnd);

    return () => {
      container.removeEventListener("mousemove", onMouseMove);
      container.removeEventListener("mouseleave", onMouseLeave);
      container.removeEventListener("click", onMouseClick);
      container.removeEventListener("touchstart", onTouchStart);
      container.removeEventListener("touchmove", onTouchMove);
      container.removeEventListener("touchend", onTouchEnd);
    };
  }, [updatePointerPosition, handlePointerLeave, handleClick]);

  return {
    containerRef,
    state,
  };
}
