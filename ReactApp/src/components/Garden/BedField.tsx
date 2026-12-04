import { useState } from "react";
import TextField from "@mui/material/TextField";

/**
 * A text field for one bed value. It shows `value` (so a drag on the canvas shows up here at once) and, while it has
 * focus, what is being typed. `onCommit` runs on blur or Enter, only if the text changed, and returns an error message
 * (shown under the field) or null.
 */
export const BedField = ({
  label,
  value,
  onCommit,
  inputMode,
}: {
  label: string;
  value: string;
  onCommit: (text: string) => string | null;
  inputMode?: "decimal" | "text";
}) => {
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const commit = () => {
    if (typed !== null && typed !== value) {
      const message = onCommit(typed);
      setError(message);
      if (message) return; // keep the text so it can be corrected
    } else {
      setError(null);
    }
    setTyped(null);
  };
  return (
    <TextField
      label={label}
      size="small"
      value={typed ?? value}
      onChange={(e) => setTyped(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commit();
        } else if (e.key === "Escape") {
          setTyped(null);
          setError(null);
        }
      }}
      error={!!error}
      helperText={error ?? undefined}
      slotProps={{ htmlInput: { inputMode: inputMode ?? "text" } }}
    />
  );
};
