import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { live } from "../compartido/vivo";
import "../compartido/estilos/tokens.css";
import "../compartido/estilos/base.css";

live.start();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
