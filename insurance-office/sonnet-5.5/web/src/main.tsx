import { createRoot } from "react-dom/client";
import { App } from "./app";

const root = createRoot(document.getElementById("root")!);

if (new URLSearchParams(location.search).get("film") === "1") {
  void import("./film/film").then((m) => m.runFilm(root));
} else {
  root.render(<App />);
}
