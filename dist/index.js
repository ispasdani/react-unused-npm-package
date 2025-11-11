import { parse } from "@babel/parser";
import * as t from "@babel/types";
import fs from "node:fs";
import { globby } from "globby";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const traverse = require("@babel/traverse").default;
const DEFAULT_PATTERNS = ["src/**/*.{js,jsx,ts,tsx}"];
const DEFAULT_IGNORE = [
    "**/node_modules/**",
    "**/*.test.*",
    "**/*.spec.*",
    "**/*.stories.*",
    "**/__tests__/**",
    "**/__mocks__/**",
];
export async function scan(options = {}) {
    const cwd = options.cwd ?? process.cwd();
    const patterns = options.patterns ?? DEFAULT_PATTERNS;
    const ignore = options.ignore ?? DEFAULT_IGNORE;
    const files = await globby(patterns, { cwd, ignore, absolute: true });
    const defined = [];
    const usedJSXNames = new Set();
    const importedLocalNames = new Set();
    const importedOriginalNames = new Set(); // from ImportSpecifier.imported
    const calledIdentifiers = new Set(); // f()
    const referencedIdentifiers = new Set(); // passed-by-name, etc.
    const isPascalCase = (name) => !!name && /^[A-Z][A-Za-z0-9]*$/.test(name);
    const isHookName = (name) => !!name && /^use[A-Z0-9]/.test(name);
    const isAnyFuncInit = (n) => n?.type === "ArrowFunctionExpression" || n?.type === "FunctionExpression";
    for (const file of files) {
        const code = fs.readFileSync(file, "utf8");
        let ast;
        try {
            ast = parse(code, {
                sourceType: "module",
                plugins: ["jsx", "typescript", "classProperties", "decorators-legacy"],
            });
        }
        catch {
            // skip files that fail to parse
            continue;
        }
        traverse(ast, {
            // component definitions
            // FunctionDeclaration
            // FunctionDeclaration
            FunctionDeclaration(path) {
                const id = path.node.id?.name;
                if (!id)
                    return;
                const looksComponent = isPascalCase(id);
                const looksHook = isHookName(id);
                const looksFunction = !looksComponent && !looksHook;
                const include = (options.scanComponents !== false && looksComponent) ||
                    (options.scanHooks && looksHook) ||
                    (options.scanFunctions && looksFunction);
                if (!include)
                    return;
                const exported = isExported(path) ? "named" : "none";
                if (exported !== "none" || options.includeLocals) {
                    defined.push({ name: id, file, export: exported });
                }
            },
            // VariableDeclarator  const Foo = () => {}
            VariableDeclarator(path) {
                const id = path.node.id?.name;
                if (!id || !isAnyFuncInit(path.node.init))
                    return;
                const looksComponent = isPascalCase(id);
                const looksHook = isHookName(id);
                const looksFunction = !looksComponent && !looksHook;
                const include = (options.scanComponents !== false && looksComponent) ||
                    (options.scanHooks && looksHook) ||
                    (options.scanFunctions && looksFunction);
                if (!include)
                    return;
                const exported = isExported(path) ? "named" : "none";
                if (exported !== "none" || options.includeLocals) {
                    defined.push({ name: id, file, export: exported });
                }
            },
            // ClassDeclaration (components only)
            ClassDeclaration(path) {
                const id = path.node.id?.name;
                if (!id || !isPascalCase(id) || options.scanComponents === false)
                    return;
                const exported = isExported(path) ? "named" : "none";
                if (exported !== "none" || options.includeLocals) {
                    defined.push({ name: id, file, export: exported });
                }
            },
            // ExportDefaultDeclaration (heuristic)
            ExportDefaultDeclaration(path) {
                if (!options.includeDefaults)
                    return;
                const decl = path.node.declaration;
                let name;
                if (decl?.type === "Identifier")
                    name = decl.name;
                else if ((decl?.type === "FunctionDeclaration" ||
                    decl?.type === "ClassDeclaration") &&
                    decl.id?.name) {
                    name = decl.id.name;
                }
                if (!name)
                    return;
                const looksComponent = isPascalCase(name);
                const looksHook = isHookName(name);
                const looksFunction = !looksComponent && !looksHook;
                const include = (options.scanComponents !== false && looksComponent) ||
                    (options.scanHooks && looksHook) ||
                    (options.scanFunctions && looksFunction);
                if (include)
                    defined.push({ name, file, export: "default" });
            },
            /// Imports: record BOTH names to survive aliasing
            ImportSpecifier(path) {
                const local = path.node.local?.name;
                const imported = t.isIdentifier(path.node.imported)
                    ? path.node.imported.name
                    : undefined;
                if (local)
                    importedLocalNames.add(local);
                if (imported)
                    importedOriginalNames.add(imported);
            },
            ImportDefaultSpecifier(path) {
                const local = path.node.local?.name;
                if (local)
                    importedLocalNames.add(local);
            },
            // Components: <Foo />
            JSXOpeningElement(path) {
                const n = path.node.name;
                if (t.isJSXIdentifier(n)) {
                    const name = n.name;
                    if (isPascalCase(name))
                        usedJSXNames.add(name);
                }
            },
            // Generic references (e.g., passed as callbacks, not called here)
            // Identifier references (covers arrays of components, render-props, etc.)
            Identifier(path) {
                if (path.isReferencedIdentifier()) {
                    referencedIdentifiers.add(path.node.name);
                }
            },
            // Also catch React.createElement(Foo) style usage
            CallExpression(path) {
                const c = path.node.callee;
                if (t.isIdentifier(c)) {
                    calledIdentifiers.add(c.name);
                }
                else if (t.isMemberExpression(c)) {
                    // React.createElement(Foo) or React["createElement"](Foo)
                    const prop = c.property;
                    if (t.isIdentifier(prop) && prop.name === "createElement") {
                        const first = path.node.arguments[0];
                        if (t.isIdentifier(first)) {
                            referencedIdentifiers.add(first.name);
                        }
                    }
                }
            },
        });
    }
    const usedNames = new Set([
        ...importedLocalNames,
        ...importedOriginalNames,
        ...usedJSXNames,
    ]);
    // Hooks & functions: calls and references
    if (options.scanHooks || options.scanFunctions) {
        for (const n of calledIdentifiers)
            usedNames.add(n);
        for (const n of referencedIdentifiers)
            usedNames.add(n);
    }
    // Components: ALSO treat identifier references as usage (arrays, render props, HOCs)
    if (options.scanComponents !== false) {
        for (const n of referencedIdentifiers)
            usedNames.add(n);
    }
    const unused = defined.filter((d) => {
        if (d.export === "default")
            return false; // heuristic until path-resolution is added
        return !usedNames.has(d.name);
    });
    return {
        defined,
        usedNames,
        unused,
        stats: {
            files: files.length,
            defined: defined.length,
            usedNames: usedNames.size,
        },
    };
}
function isExported(path) {
    let p = path;
    while (p && !p.isProgram()) {
        if (p.isExportNamedDeclaration())
            return true;
        if (p.parentPath?.isExportNamedDeclaration?.())
            return true;
        p = p.parentPath;
    }
    return false;
}
