import { useEffect, useMemo } from "react";
import { observer } from "mobx-react-lite";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import { keyframes } from "@mui/material/styles";
import { LoadingSpinnerViewModel } from "../../viewModels/LoadingSpinnerViewModel";

const sprout = keyframes`
  0%, 100% { transform: scale(0.85) rotate(-6deg); }
  50% { transform: scale(1) rotate(6deg); }
`;
const fade = keyframes`
  0%, 100% { opacity: 0.5; }
  50% { opacity: 1; }
`;

export interface LoadingSpinnerProps {
  /** Accessible name and visible caption. */
  label?: string;
  /** `page` centres in the content area; `overlay` covers its positioned parent. */
  variant?: "page" | "overlay";
}

/** Shared loading indicator (a sprouting seedling), shown only after a short delay. */
export const LoadingSpinner = observer(({ label = "Loading…", variant = "page" }: LoadingSpinnerProps) => {
  const viewModel = useMemo(() => new LoadingSpinnerViewModel(), []);

  useEffect(() => {
    viewModel.start();
    return viewModel.stop;
  }, [viewModel]);

  if (!viewModel.isVisible) {
    return null;
  }

  return (
    <Box
      role="progressbar"
      aria-label={label}
      aria-busy="true"
      sx={
        variant === "overlay"
          ? { position: "absolute", inset: 0, display: "grid", placeItems: "center", pointerEvents: "none" }
          : { display: "flex", justifyContent: "center", pt: 8 }
      }
    >
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
        <Box
          component="svg"
          viewBox="0 0 48 48"
          width={48}
          height={48}
          aria-hidden="true"
          sx={{
            transformOrigin: "50% 100%",
            animation: `${sprout} 1.6s ease-in-out infinite`,
            "@media (prefers-reduced-motion: reduce)": { animation: `${fade} 2s ease-in-out infinite` },
          }}
        >
          <path d="M24 44V22" stroke="#4e7a3a" strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M24 26C14 26 8 20 8 11c10 0 16 5 16 15z" fill="#6aa84f" />
          <path d="M24 22C24 13 30 7 40 7c0 9-6 15-16 15z" fill="#8bc34a" />
          <path d="M16 44h16" stroke="#8d6e4a" strokeWidth="3" strokeLinecap="round" />
        </Box>
        <Typography variant="caption" color="text.secondary">
          {label}
        </Typography>
      </Box>
    </Box>
  );
});
