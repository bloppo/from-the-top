export const manifest = {
  name: 'generated-project', private: true, type: 'module',
  scripts: { build: 'tsc -p tsconfig.json && vite build', start: 'node --env-file=.env build/backend/server.js' },
  dependencies: { express: '^5.1.0', pg: '^8.16.0', react: '^19.2.0', 'react-dom': '^19.2.0' },
  devDependencies: {
    '@types/express': '^5.0.0', '@types/node': '^24.0.0', '@types/pg': '^8.15.0',
    '@types/react': '^19.2.0', '@types/react-dom': '^19.2.0',
    typescript: '^5.9.0', vite: '^8.0.0', tailwindcss: '^4.2.0', '@tailwindcss/vite': '^4.2.0',
  },
}

const tsconfig = {
  compilerOptions: {
    target: 'ES2022', module: 'NodeNext', jsx: 'react-jsx', strict: true,
    types: ['node', 'vite/client'], skipLibCheck: true, outDir: 'build', rootDir: '.',
  },
  include: ['frontend', 'backend', 'shared', 'vite.config.ts'],
}

export function projectTemplates(names: string[], labels: string[], permissions: string[]) {
  const imports = names.flatMap(n => [
    `import { register${n}Api } from './routes/${n}.api.js'`,
    `import { ${n}Repository } from './repositories/${n}.repository.js'`,
  ])
  const register = names.map(n => `register${n}Api<RequestHandler>(app, new ${n}Repository(pool), access)`)
  const server = `import express, { type RequestHandler } from 'express'
import { Pool } from 'pg'
${imports.join('\n')}

const { DATABASE_URL, APP_PASSWORD, ALLOW_WRITES } = process.env
if (!DATABASE_URL || !APP_PASSWORD) throw new Error('Set DATABASE_URL and APP_PASSWORD in .env')
const pool = new Pool({ connectionString: DATABASE_URL })
const app = express()
const expected = 'Basic ' + Buffer.from('local:' + APP_PASSWORD).toString('base64')
const permissions: string[] = ${JSON.stringify(permissions)}
const allowed = permissions.filter(p => ALLOW_WRITES === 'true' || p.endsWith(':read'))
const requireAuthentication: RequestHandler = (req, res, next) => {
  if (req.headers.authorization === expected) return next()
  res.set('WWW-Authenticate', 'Basic realm="Local project"').sendStatus(401)
}
const access = {
  requireAuthentication,
  requirePermission: (permission: string): RequestHandler => (_req, res, next) => {
    if (allowed.includes(permission)) return next()
    res.sendStatus(403)
  },
}
app.use((req, res, next) => {
  if (req.headers.host !== '127.0.0.1:3100' ||
    (req.method !== 'GET' && req.headers.origin !== 'http://127.0.0.1:3100')) {
    res.sendStatus(403)
    return
  }
  next()
})
app.use(requireAuthentication, express.json())
app.get('/permissions', (_req, res) => res.json(allowed))
${register.join('\n')}
app.use(express.static('dist'))
app.listen(3100, '127.0.0.1', () => console.log('http://127.0.0.1:3100'))
`
  const app = `import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
${names.map(n => `import ${n}Page from './pages/${n}Page.js'`).join('\n')}

const pages = [${names.map(n => n + 'Page').join(', ')}]
const labels = ${JSON.stringify(labels)}
function App({ permissions }: { permissions: string[] }) {
  const [selected, select] = useState(0)
  const Page = pages[selected]
  return <main className="mx-auto max-w-7xl space-y-6 p-6">
    <nav className="flex flex-wrap gap-2">{labels.map((label, i) =>
      <button key={i} aria-pressed={selected === i} onClick={() => select(i)}
        className="rounded-md bg-blue-100 px-4 py-2 aria-pressed:bg-blue-800 aria-pressed:text-white">{label}</button>)}</nav>
    <Page permissions={permissions}/>
  </main>
}

const root = createRoot(document.getElementById('root')!)
fetch('/permissions').then(async response => {
  if (!response.ok) throw new Error()
  root.render(<App permissions={await response.json()}/>)
}).catch(() => root.render(<p>Unable to load permissions. Reload to retry.</p>))
`
  return {
    'package.json': JSON.stringify(manifest, null, 2),
    'tsconfig.json': JSON.stringify(tsconfig, null, 2),
    'vite.config.ts': "import tailwindcss from '@tailwindcss/vite'\nexport default { plugins: [tailwindcss()] }\n",
    'index.html': '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Generated project</title><div id="root"></div><script type="module" src="/frontend/App.tsx"></script></html>',
    'frontend/style.css': '@import "tailwindcss";\n',
    'frontend/App.tsx': app,
    'backend/server.ts': server,
    '.env.example': 'DATABASE_URL=\nAPP_PASSWORD=\nALLOW_WRITES=false\n',
    '.gitignore': '.env\nnode_modules/\nbuild/\ndist/\n',
    'README.md': `# Local PostgreSQL project

1. Install Node.js 24 and PostgreSQL. Review database/schema.sql and apply it once to an empty development database using psql or your SQL editor.
2. Copy .env.example to .env. Set DATABASE_URL to the PostgreSQL connection string and APP_PASSWORD to a unique random ASCII password. Keep .env private.
3. Run npm install, npm run build and npm start from this directory.
4. Open http://127.0.0.1:3100 and sign in as local with your configured password. Set ALLOW_WRITES=true and restart to enable available create, update and delete actions.

This single-user HTTP Basic server is for local development only. Replace its authentication and permissions before deploying. See documentation for model details and per-table OpenAPI specifications.
`,
  }
}
