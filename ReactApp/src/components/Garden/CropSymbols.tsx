import { memo } from "react";
import { cropIconId } from "../../garden/cropSprites";

// Every icon file, as raw SVG text. Loaded once with the app bundle.
const files = import.meta.glob("../../assets/crops/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

const inner = (svg: string) => svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

/**
 * The crop icons, defined once inside the canvas's <svg>. Each is a group centred on 0 and drawn in a 100 x 100 box, so a
 * plant is `<use href="#crop-icon-tomato" transform="translate(x y) scale(diameter / 100)">`.
 */
export const CropSymbols = memo(() => (
  <defs>
    {Object.entries(files).map(([file, svg]) => {
      const name = file.replace(/^.*\//, "").replace(/\.svg$/, "");
      return <g key={name} id={cropIconId(name)} dangerouslySetInnerHTML={{ __html: inner(svg) }} />;
    })}
  </defs>
));
