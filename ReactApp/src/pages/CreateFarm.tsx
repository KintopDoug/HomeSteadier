import { useMemo } from "react";
import { observer } from "mobx-react-lite";
import { FarmForm } from "../components/Farm/FarmForm";
import { FarmFormViewModel } from "../viewModels/FarmFormViewModel";

/** Lets any signed-in user create an additional farm; they become its admin. */
export const CreateFarm = observer(() => {
  const viewModel = useMemo(() => new FarmFormViewModel(), []);
  return (
    <div className="edit-farm-page">
      <FarmForm viewModel={viewModel} />
    </div>
  );
});
