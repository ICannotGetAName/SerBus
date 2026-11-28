import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
// styles.css holds the layout; styles-v2.css gives it this branch's look.
import "./styles.css";
import "./styles-v2.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
