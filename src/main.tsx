import React from "react";
import { createRoot } from "react-dom/client";
import NexusApp from "./Nexus";
import "./styles.css";

createRoot(document.getElementById("root")!).render(<React.StrictMode><NexusApp /></React.StrictMode>);
