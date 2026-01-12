import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {/* BrowserRouter keeps the URL in sync with our UI */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
);
