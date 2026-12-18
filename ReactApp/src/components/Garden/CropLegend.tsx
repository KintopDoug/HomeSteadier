import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { cropColour, cropSymbolId } from "../../garden/cropSprites";
import { layoutPlants, plantsInArea } from "../../garden/plantLayout";
import type { GardenBed } from "../../viewModels/GardenViewModel";

/**
 * Prototype (garden-canvas-restyle): what grows in this garden, as chips with each crop's sprite, its area tint and how many
 * plants fit. The sprites are `<use>` references to the icons the plan's <svg> defines (CropSymbols), so the plan must be
 * mounted, which it always is (the 3D view sits on top of it).
 */
export const CropLegend = observer(({ beds }: { beds: GardenBed[] }) => {
  const key = JSON.stringify(beds.map((b) => [b.placement.shape, b.plantings.map((p) => [p.id, p.cropTypeId, p.spacingInches, p.shape])]));
  const crops = useMemo(() => {
    const totals = new Map<number, { name: string; plants: number; beds: Set<number> }>();
    for (const bed of beds) {
      const plants = layoutPlants(bed.plantings, bed.placement.shape);
      for (const area of bed.plantings) {
        const t = totals.get(area.cropTypeId) ?? { name: area.cropName, plants: 0, beds: new Set<number>() };
        t.plants += plantsInArea(plants, area);
        t.beds.add(bed.id);
        totals.set(area.cropTypeId, t);
      }
    }
    return [...totals].map(([id, t]) => ({ id, ...t })).sort((a, b) => a.name.localeCompare(b.name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (crops.length === 0) return null;
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", alignItems: "center" }} data-testid="crop-legend" aria-label="Crops in this garden">
      <Typography variant="overline" color="text.secondary" sx={{ mr: 0.5, lineHeight: 1 }}>
        Growing
      </Typography>
      {crops.map((c) => (
        <Stack
          key={c.id}
          direction="row"
          spacing={0.75}
          sx={{
            alignItems: "center",
            pl: 0.5,
            pr: 1.25,
            py: 0.25,
            borderRadius: 999,
            bgcolor: "#fffdf6",
            border: "1px solid rgba(30, 20, 8, 0.12)",
            boxShadow: `inset 3px 0 0 ${cropColour(c.id)}`,
          }}
        >
          <svg width={26} height={26} viewBox="-50 -50 100 100" aria-hidden>
            <circle r={50} fill="#6b4a2e" />
            <use href={`#${cropSymbolId(c.name)}`} transform="scale(0.92)" />
          </svg>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {c.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {c.plants} {c.plants === 1 ? "plant" : "plants"}
            {c.beds.size > 1 ? ` · ${c.beds.size} beds` : ""}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
});
