import { createFileRoute } from "@tanstack/react-router";
import { CreateFarm } from "../pages/CreateFarm";

export const Route = createFileRoute("/_authenticated/create-farm")({
  component: CreateFarm,
});
