import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { Authenticated, ConvexReactClient, Unauthenticated } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { api } from "../convex/_generated/api";
import { App } from "./App";
import { Landing } from "./Landing";
import { SignIn } from "./SignIn";
import { useHash } from "./lib";
import "./styles.css";

const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL as string);

function Welcome() {
  const hash = useHash();
  if (hash === "#/login" || hash === "#/signup") return <SignIn isNew={hash === "#/signup"} />;
  return <Landing />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ConvexAuthProvider client={convex} api={api.auth}>
      <Authenticated>
        <App />
      </Authenticated>
      <Unauthenticated>
        <Welcome />
      </Unauthenticated>
    </ConvexAuthProvider>
  </StrictMode>,
);
