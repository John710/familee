/**
 * Familee - making `@/...` mean `src/...` for the unit tests
 *
 * The application is compiled by Next.js, which reads the alias from tsconfig.json. A unit test runs
 * under plain Node, which does not, so the same prefix is resolved here: the hook is registered when
 * the test runner loads this file (`node --import ./tests/loader.mjs --test tests/`).
 */

import { statSync } from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// Environment variables for tests: lib/env.ts reads them on import.
process.env.DATABASE_URL ??= "postgres://familee:familee@localhost:5432/familee";
process.env.BETTER_AUTH_SECRET ??= "test-secret-0123456789abcdef0123456789";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

registerHooks({
    resolve(specifier, context, nextResolve) {
        let base;
        if (specifier.startsWith("@/")) {
            base = path.join(root, "src", specifier.slice(2));
        } else if (
            specifier.startsWith(".") &&
            context.parentURL?.startsWith(pathToFileURL(root).href)
        ) {
            base = fileURLToPath(new URL(specifier, context.parentURL));
        } else {
            return nextResolve(specifier, context);
        }
        for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts")]) {
            try {
                if (statSync(candidate).isFile()) {
                    return { url: pathToFileURL(candidate).href, shortCircuit: true };
                }
            } catch {
                // not there - try the next candidate
            }
        }
        // A directory specifier (e.g. "@/db/schema") resolves to its index.ts,
        // as the bundler does; plain Node ESM refuses directory imports.
        try {
            if (statSync(base).isDirectory()) {
                return { url: pathToFileURL(path.join(base, "index.ts")).href, shortCircuit: true };
            }
        } catch {
            // not a directory either - fall through to the default resolver
        }
        return nextResolve(specifier, context);
    },
});
