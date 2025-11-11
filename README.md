# 🧹 react-unused

**react-unused** is a CLI tool that scans your React (JS/TS) codebase and reports **unused components, hooks, and exported functions** — helping you identify dead code.

It uses static analysis to parse your files, collect all defined symbols (functions, components, hooks, classes), and detect where they’re referenced, imported, or rendered in JSX.  
With the latest version, it also supports:

✅ React components (`PascalCase`)  
✅ Custom hooks (`useSomething`)  
✅ Exported functions  
✅ Local components (like `LineLayer` or `PointLayer`)  
✅ JSX usage, import usage, function call usage, and variable references  

---

## 🚀 Installation

### Local dev install
Clone or install via npm:

```bash
npm install -D react-unused
Or, if you’re testing your local build:

bash
Copy code
npm run build
npm link
Now in any project you want to test:

bash
Copy code
npm link react-unused
🧠 Usage
Run from the root of your React project:

bash
Copy code
react-unused
By default, it scans:

All .js, .jsx, .ts, .tsx files under src/

Ignores tests, stories, and mocks

Reports components only

🔍 Example output
sql
Copy code
react-unused — scan results
  Files scanned: 1980
  Symbols defined: 965
  Distinct used names: 2213

⚠️  Potentially unused symbols:
  • Footerbar  (src/components/footerbar/footerbar.tsx)
  • DragWidget (src/components/icons/dragWidget.tsx)
  • useUserInvitationSend (src/controller/admin/user/useUserInvitationSend.ts)

Tip: enable hooks/functions with --scan-hooks / --scan-functions. 
      Include locals like LineLayer with --include-locals.
      Default exports may require path resolution.
⚙️ CLI Options
Option	Description	Default
-p, --patterns <globs...>	Glob patterns to include	src/**/*.{js,jsx,ts,tsx}
-i, --ignore <globs...>	Glob patterns to ignore	Tests, stories, mocks
--include-defaults	Attempt to include default-exported symbols	false
--scan-hooks	Include React hooks (e.g., useSomething)	false
--scan-functions	Include exported plain functions	false
--no-scan-components	Disable component scanning	false
--include-locals	Include non-exported locals (like render props, inner functions)	false
--json	Output machine-readable JSON (useful for CI)	false

🧩 Examples
1️⃣ Default scan (components only)
bash
Copy code
react-unused
2️⃣ Scan hooks and functions
bash
Copy code
react-unused --scan-hooks --scan-functions
3️⃣ Include local functions (e.g., LineLayer, render props)
bash
Copy code
react-unused --scan-hooks --scan-functions --include-locals
4️⃣ JSON output for CI
bash
Copy code
react-unused --json > unused.json
jq '.unused | length' unused.json
Exit code 1 means unused symbols were found — perfect for CI/CD pipelines.

🧠 What It Detects
Category	Examples	Detection Method
Components	function NavBar() {}, const Button = () => {}, class Card extends React.Component	JSX usage, identifier references, imports
Hooks	export const useFetch = ..., function useForm() {}	Function call useForm(), import usage
Functions	export function calculateTotal() {}	Called anywhere or referenced by name
Locals	const LineLayer = (...) => {} inside another file	Identifier reference detection

⚡ Features
Uses Babel parser for JSX/TypeScript support

Follows imports and re-exports (basic aliasing)

Detects usage via:

JSX elements (<Foo />)

Imports (import { Foo } from ...)

Function calls (Foo())

Identifier references (variables passed to arrays or props)

React.createElement(Foo) usage

Skips ignored directories (tests, mocks, stories)

CI-friendly JSON output with proper exit codes

🧰 Roadmap
 Barrel re-export graph (export { Foo } from './foo')

 Path resolution for default exports

 .react-unusedignore file to suppress known false positives

 VS Code extension integration

 ESLint plugin version

🛠 Development
If you’re developing or debugging the CLI:

bash
Copy code
npm run build
npm link
react-unused --scan-hooks --scan-functions --include-locals
Or run directly without linking:

bash
Copy code
npm run dev
📜 License
MIT © 2025

❤️ Credits
Built by the community for React developers who care about clean codebases.
Inspired by ts-prune, depcheck, and the endless hunt for unused React components.
