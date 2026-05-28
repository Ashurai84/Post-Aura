import dotenv from "dotenv";

let loaded = false;

export function loadEnv() {
  if (loaded) return;

  dotenv.config({ path: "backend/.env", quiet: true });
  dotenv.config({ path: ".env", quiet: true });

  loaded = true;
}

loadEnv();
