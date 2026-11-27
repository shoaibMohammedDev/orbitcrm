import js from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(js.configs.recommended, ...tseslint.configs.recommended, {
  files: ["**/*.{ts,tsx,mjs,cjs}"],
  rules: {
    // Keeps type-only imports separate so they are erased at build time and cannot create
    // runtime import cycles.
    "@typescript-eslint/consistent-type-imports": "error",
  },
});
