import dotenv from "dotenv";
import path from "path";

let loaded = false;

export function loadEnv() {
  if (loaded) return;

  dotenv.config({ path: "backend/.env", quiet: true });
  dotenv.config({ path: ".env", quiet: true });
  dotenv.config({ path: path.resolve(__dirname, "../.env"), quiet: true });
  dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

  loaded = true;
}

loadEnv();
