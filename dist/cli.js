#!/usr/bin/env node
import { Command } from "commander";
import chalk from "chalk";
import path from "node:path";
import { scan } from "./index.js";
const program = new Command();
program
    .name("react-unused")
    .description("Scan a React codebase and report unused components/hooks/functions")
    .version("0.2.0")
    .option("-p, --patterns <globs...>", "Glob patterns to include (default: src/**/*.{js,jsx,ts,tsx})", ["src/**/*.{js,jsx,ts,tsx}"])
    .option("-i, --ignore <globs...>", "Glob patterns to ignore (tests, stories, and mocks by default)", [
    "**/node_modules/**",
    "**/*.test.*",
    "**/*.spec.*",
    "**/*.stories.*",
    "**/__tests__/**",
    "**/__mocks__/**",
])
    .option("--include-defaults", "Attempt to include default-exported symbols", false)
    .option("--scan-hooks", "Also scan custom hooks (useX)", false)
    .option("--scan-functions", "Also scan exported functions", false)
    .option("--no-scan-components", "Disable scanning React components (PascalCase)")
    .option("--include-locals", "Also analyze non-exported locals (can be noisy)", false)
    .option("--json", "Output JSON only", false)
    .parse(process.argv);
(async () => {
    const opts = program.opts();
    const result = await scan({
        patterns: opts.patterns,
        ignore: opts.ignore,
        includeDefaults: Boolean(opts.includeDefaults),
        scanComponents: Boolean(opts.scanComponents),
        scanHooks: Boolean(opts.scanHooks),
        scanFunctions: Boolean(opts.scanFunctions),
        includeLocals: Boolean(opts.includeLocals),
    });
    // JSON mode for CI or scripting
    if (opts.json) {
        const payload = {
            stats: result.stats,
            unused: result.unused.map((u) => ({
                name: u.name,
                file: path.relative(process.cwd(), u.file),
                export: u.export,
            })),
            defined: result.defined.map((d) => ({
                name: d.name,
                file: path.relative(process.cwd(), d.file),
                export: d.export,
            })),
        };
        console.log(JSON.stringify(payload, null, 2));
        process.exit(result.unused.length ? 1 : 0);
    }
    // Human-readable output
    console.log(chalk.bold("react-unused — scan results"));
    console.log(`  Files scanned: ${result.stats.files}`);
    console.log(`  Symbols defined: ${result.stats.defined}`);
    console.log(`  Distinct used names: ${result.stats.usedNames}\n`);
    if (result.unused.length === 0) {
        console.log(chalk.green("✅ No unused symbols found! 🎉"));
        process.exit(0);
    }
    console.log(chalk.yellow.bold("⚠️  Potentially unused symbols:"));
    for (const item of result.unused) {
        const rel = path.relative(process.cwd(), item.file);
        console.log(`  • ${chalk.yellow(item.name)}  ${chalk.gray(`(${rel})`)}`);
    }
    console.log(`\n${chalk.dim("Tip: enable hooks/functions with --scan-hooks / --scan-functions.\n" +
        "      Include locals like LineLayer with --include-locals.\n" +
        "      Default exports may require path resolution.")}`);
    process.exit(1);
})();
