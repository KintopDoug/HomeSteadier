import { lazy } from "react";

/** Prototype (garden-canvas-restyle): three.js is only downloaded when someone opens the 3D view. */
export const Garden3D = lazy(() => import("./Garden3D"));
