import type { GeneratedFile, GenerationOptions, Resource } from './types'
import { components } from './componentGenerator'
import { formFile } from './formGenerator'
import { frontendApi } from './frontendApiGenerator'
import { frontendTests } from './frontendTestGenerator'

const styles = /* language=TEXT */ `* { box-sizing:border-box }
body { margin:0; background:#f5f8fc; color:#0f2341; font:15px/1.5 system-ui,sans-serif }
button,input,select { font:inherit; border:1px solid #cbd9eb; border-radius:8px; padding:8px 13px; color:inherit; background:white }
button { cursor:pointer; font-weight:600 }
button:hover { filter:brightness(.96) }
button:disabled { opacity:.55; cursor:wait }
button.primary { background:#1555be; border-color:#1555be; color:white }
button.danger, [role=alert] { color:#991b1b; background:#fef2f2 }
[role=status] { color:#065f46; background:#ecfdf5 }
p { margin:12px 0; overflow-wrap:anywhere }
[role=alert],[role=status] { padding:10px; border-radius:8px }
aside { padding:20px 14px; background:#102748; color:white; min-width:216px }
aside.compact { min-width:0 }
aside button { color:#123a74; background:#dbeafe; border:none; font-size:14px }
nav strong { display:block; max-width:220px; font-size:20px; overflow-wrap:anywhere; margin:22px 8px }
nav button { background:none; text-align:left; display:block; color:#dceaff; width:100%; max-width:230px; overflow-wrap:anywhere }
nav button:hover, nav button[aria-current] { background:#254f87; color:white }
small,nav h2 { font-weight:700; text-transform:uppercase; letter-spacing:.1em; font-size:12px; color:#315aa0 }
nav h2 { margin:24px 12px 6px; color:#a0bee7 }
main { max-width:1500px; overflow-wrap:anywhere }
h1 { font-size:30px; margin:6px 0 16px; font-weight:700 }
h2 { font-size:21px; font-weight:700; margin-bottom:16px }
.panel,.cards button,dialog { border:1px solid #dbe5f1; padding:22px; background:white; border-radius:14px; box-shadow:0 3px 10px #0f234106 }
.cards { margin-top:24px }
.cards button { display:grid; gap:10px; align-content:start; text-align:left; overflow-wrap:anywhere }
.cards strong { font-size:20px }
.cards span { color:#536782; font-size:13px; font-weight:400 }
.bar { margin-bottom:15px }
input[type=search] { width:min(100%,320px) }
table { border-collapse:collapse; font-size:14px }
th,td { text-align:left; padding:10px 14px; min-width:110px; max-width:420px; overflow-wrap:anywhere }
td:last-child { white-space:nowrap }
th { background:#c8defc }
tbody tr:nth-child(odd) { background:#eff6ff }
tbody tr:nth-child(even) { background:#e0efff }
td button { padding:5px 10px; color:#144b99 }
dialog { margin:auto; width:min(520px,94vw); max-height:88vh; overflow:auto; color:inherit }
dialog::backdrop { background:#10274880 }
label { display:block; font-size:14px; font-weight:600 }
label input:not([type=checkbox]),label select { display:block; width:100%; margin-top:5px; font-weight:400 }
input:read-only:not([type=checkbox]),select:disabled { background:#eef2f7 }
fieldset { border:1px solid #cbd9eb; border-radius:8px; padding:12px; min-width:0 }
legend { padding:0 5px; color:#315aa0 }
.actions { margin-top:20px }
@media(max-width:640px){ .panel { padding:12px } aside { padding:12px } }
`

const fallback = /* language=TEXT */ `.shell { min-height:100vh }
main { flex:1; min-width:0; padding:24px }
.cards,.fields { display:grid; gap:16px }
.cards { grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr)) }
.actions,.bar { display:flex; flex-wrap:wrap; gap:12px; justify-content:flex-end }
.bar { justify-content:space-between; align-items:center }
.scroll { overflow-x:auto }
table { width:100% }
@media(min-width:768px){ .shell { display:flex } }
`

export const previewStyles = fallback + styles

export function frontendResources(resources: Resource[]) {
  return resources.map(({ kind, route, name, fields }) => ({
    kind, route, name, fields,
    title: kind === 'root' ? route.split('/').pop()!.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ')
      : name.replace(/([a-z0-9])([A-Z])/g, '$1 $2'),
  }))
}

function model(project: string, resources: Resource[]) {
  const definitions = frontendResources(resources)
  return /* language=TEXT */ `export type Field = {
  name: string; type: string; required: boolean; identifier: boolean; unique: boolean
  fallback?: string; values?: string[]; target?: string
}
export type Resource = {
  name: string; title: string; route: string; kind: 'root' | 'command' | 'type'; fields: Field[]
}
export function label(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1).replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim()
}

export const project = ${JSON.stringify(project)}
export const resources: Resource[] = ${JSON.stringify(definitions, null, 2)}
`
}

export function generateFrontend(project: string, resources: Resource[], options: GenerationOptions): GeneratedFile[] {
  const { tailwind, frontendTests: tests } = options
  const pkg = {
    name: 'generated-frontend', private: true, type: 'module',
    scripts: { dev: 'vite', build: 'tsc --noEmit && vite build', ...(tests && { test: 'vitest run --environment jsdom' }) },
    dependencies: { react: '^19.2.0', 'react-dom': '^19.2.0' },
    devDependencies: {
      vite: '^7.2.0', '@vitejs/plugin-react': '^5.1.0', typescript: '^5.9.3',
      '@types/react': '^19.2.0', '@types/react-dom': '^19.2.0', '@types/node': '^22.0.0',
      ...(tailwind && { tailwindcss: '^4.1.0', '@tailwindcss/vite': '^4.1.0' }),
      ...(tests && { vitest: '^4.0.0', jsdom: '^27.0.0', '@testing-library/react': '^16.3.0',
        '@testing-library/dom': '^10.4.0', '@testing-library/user-event': '^14.6.0' }),
    },
  }
  const config = {
    compilerOptions: { target: 'ES2022', module: 'ESNext', moduleResolution: 'Bundler', jsx: 'react-jsx',
      strict: true, noEmit: true, skipLibCheck: true, types: ['vite/client', 'node'] },
    include: ['src', 'tests', 'vite.config.ts'],
  }
  const vite = /* language=TEXT */ `import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
${tailwind ? "import tailwindcss from '@tailwindcss/vite'" : ''}

export default defineConfig({
  plugins: [react()${tailwind ? ', tailwindcss()' : ''}],
  server: { proxy: { '/api': process.env.API_TARGET || 'http://127.0.0.1:3000' } },
})
`
  const entry = /* language=TEXT */ `import { createRoot } from 'react-dom/client'
import App from './App'
import { project } from './model'
import './index.css'

document.title = project
createRoot(document.getElementById('root')!).render(<App />)
`
  return [
    { path: 'frontend/package.json', content: JSON.stringify(pkg, null, 2) + '\n' },
    { path: 'frontend/tsconfig.json', content: JSON.stringify(config, null, 2) + '\n' },
    { path: 'frontend/vite.config.ts', content: vite },
    { path: 'frontend/index.html', content: '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dashboard</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n' },
    { path: 'frontend/src/main.tsx', content: entry },
    { path: 'frontend/src/index.css', content: (tailwind ? '@import "tailwindcss";\n' : fallback) + styles },
    { path: 'frontend/src/model.ts', content: model(project, resources) },
    ...components(), formFile(), frontendApi(), ...(tests ? frontendTests() : []),
  ]
}
