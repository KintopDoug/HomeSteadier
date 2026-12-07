import { useEffect, type RefObject } from "react";
import type { GardenViewModel } from "../viewModels/GardenViewModel";

/** Keys typed into a field, or a button press, are not canvas input. */
const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName));

/** Arrow keys are not canvas input while the focus is in a text field. */
const isEditing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/**
 * Wires the garden canvas to the DOM: tracks its size, zooms on the wheel (a non-passive listener, so the page does
 * not scroll), and forwards window key events to the view model. The key rules themselves live in
 * `GardenViewModel.handleKey`; this hook only reads the event and acts on the answer.
 */
export const useGardenCanvas = (viewModel: GardenViewModel, canvasRef: RefObject<HTMLDivElement | null>) => {
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const measure = () => viewModel.setSize(el.clientWidth, el.clientHeight);
    measure();
    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(el);
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      viewModel.wheel(e.deltaY, e.deltaMode, { x: e.clientX - rect.left, y: e.clientY - rect.top });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      resizeObserver.disconnect();
      el.removeEventListener("wheel", onWheel);
    };
  }, [viewModel, canvasRef]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const used = viewModel.handleKey({
        key: e.key,
        code: e.code,
        altKey: e.altKey,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        shiftKey: e.shiftKey,
        editing: isEditing(e.target),
        typing: isTyping(e.target),
      });
      if (used) e.preventDefault();
    };
    const up = (e: KeyboardEvent) => viewModel.handleKeyUp(e.code);
    const blur = () => viewModel.setSpaceDown(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [viewModel]);
};
