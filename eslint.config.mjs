import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // The company is in the URL (/{companyId}/page, lib/company-path.ts): these wrappers keep it there.
  {
    files: ["app/**", "components/**", "features/**", "hooks/**", "lib/**"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next/link", message: "Use @/components/app-link: it keeps the company in the URL." },
            {
              name: "next/navigation",
              importNames: ["usePathname", "useRouter"],
              message: "Use @/lib/navigation: it handles the company in the URL.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
