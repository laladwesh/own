import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { readdirSync, readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'

// Drafts (anything containing "[NEEDS CONFIRMATION") are visible in `npm run dev` and removed
// from `npm run build`: incident drafts are filtered out of the incidents module, and the
// `virtual:notes` module only lists published notes, so a draft's text (and even its file name)
// never reaches the bundle.
const MARK = '[NEEDS CONFIRMATION'
const NOTES_DIR = fileURLToPath(new URL('./src/content/notes/', import.meta.url))
const VIRTUAL_NOTES = '\0virtual:notes'
const CASE_DIR = fileURLToPath(new URL('./src/content/case-studies/', import.meta.url))
const VIRTUAL_CASES = '\0virtual:case-studies'

// Layer A of the "full stack, literally" background: each homepage section's own real source,
// trimmed, as a virtual module. `fs.js` also exposes these as cat-able files under ~/src.
const COMPONENTS_DIR = fileURLToPath(new URL('./src/components/', import.meta.url))
const VIRTUAL_SECTION_CODE = '\0virtual:section-code'
const SECTION_FILES = [
  ['home', 'Hero.jsx'],
  ['next', 'DeploymentPass.jsx'],
  ['about', 'About.jsx'],
  ['pipeline', 'Pipeline.jsx'],
  ['skills', 'Skills.jsx'],
  ['deployments', 'Deployments.jsx'],
  ['caseStudies', 'CaseStudies.jsx'],
  ['images', 'Images.jsx'],
  ['dashboard', 'Dashboard.jsx'],
  ['releases', 'Releases.jsx'],
  ['openSource', 'OpenSource.jsx'],
  ['education', 'Education.jsx'],
  ['cronjobs', 'Cronjobs.jsx'],
  ['ships', 'Ships.jsx'],
  ['contact', 'Contact.jsx'],
]
const MAX_LINES = 45
// A defensive scrub: these files are just UI components, but never ship a line that looks like a
// secret, token, password or a URL to something other than this site's own public pages.
const SECRET_LINE = /(api[_-]?key|token|secret|password|authorization)\s*[:=]/i
const INTERNAL_URL = /https?:\/\/(?!(www\.)?(github\.com|iitg\.ac\.in|avinashgupta\.in))[\w.-]+/i
const scrub = (line) => (SECRET_LINE.test(line) || INTERNAL_URL.test(line) ? '// [redacted]' : line)

const sectionCode = () => ({
  name: 'section-code',
  resolveId(id) {
    if (id === 'virtual:section-code') return VIRTUAL_SECTION_CODE
    return null
  },
  load(id) {
    if (id !== VIRTUAL_SECTION_CODE) return null
    const out = {}
    for (const [sectionId, fileName] of SECTION_FILES) {
      const full = COMPONENTS_DIR + fileName
      this.addWatchFile(full)
      const raw = readFileSync(full, 'utf8')
      const lines = raw.split('\n').slice(0, MAX_LINES).map(scrub)
      out[sectionId] = { path: `src/components/${fileName}`, lines }
    }
    return `export default ${JSON.stringify(out)};`
  },
})

// Layer C of the "full stack, literally" background: a real xxd-style dump of the site's own
// built JS bundle, generated once per build (not faked, and never embedded in the bundle itself
// to avoid a chicken-and-egg problem — the client fetches it as a plain asset at runtime).
const dumpRows = (bytes, baseOffset) => {
  const rows = []
  for (let i = 0; i < bytes.length; i += 16) {
    const chunk = bytes.subarray(i, i + 16)
    const hex = Array.from(chunk, (b) => b.toString(16).padStart(2, '0'))
    const ascii = Array.from(chunk, (b) => (b >= 32 && b < 127 ? String.fromCharCode(b) : '.')).join('')
    rows.push({ offset: baseOffset + i, hex, ascii })
  }
  return rows
}
const EASTER_EGGS = ['chai > coffee', 'no friday deploys', 'INC-001']
const hexdump = () => ({
  name: 'hexdump',
  apply: 'build',
  generateBundle(_opts, bundle) {
    const chunks = Object.values(bundle).filter((c) => c.type === 'chunk')
    const entry = chunks.find((c) => c.isEntry) ?? chunks.find((c) => c.fileName.includes('index'))
    if (!entry) return
    const bytes = Buffer.from(entry.code, 'utf8')
    const head = dumpRows(bytes.subarray(0, 512), 0)
    const eggs = EASTER_EGGS.map((label) => {
      const offset = entry.code.indexOf(label)
      if (offset === -1) return null
      return { label, offset, rows: dumpRows(bytes.subarray(offset, offset + 32), offset) }
    }).filter(Boolean)
    this.emitFile({ type: 'asset', fileName: 'hexdump.json', source: JSON.stringify({ file: entry.fileName, head, eggs }) })
  },
})

const stripDrafts = () => {
  let building = false
  return {
    name: 'strip-drafts',
    enforce: 'pre',
    configResolved(config) {
      building = config.command === 'build'
    },
    resolveId(id) {
      if (id === 'virtual:notes') return VIRTUAL_NOTES
      if (id === 'virtual:case-studies') return VIRTUAL_CASES
      return null
    },
    // Notes and case studies: every markdown file, minus drafts in a production build.
    load(id) {
      const dir = id === VIRTUAL_NOTES ? NOTES_DIR : id === VIRTUAL_CASES ? CASE_DIR : null
      if (!dir) return null
      const items = []
      for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
        this.addWatchFile(dir + f)
        const raw = readFileSync(dir + f, 'utf8')
        if (building && raw.includes(MARK)) continue
        items.push({ slug: f.replace(/\.md$/, ''), raw })
      }
      return `export default ${JSON.stringify(items)};`
    },
    async transform(code, id) {
      if (!building) return null
      const file = id.split('?')[0].replace(/\\/g, '/')
      if (file.endsWith('/src/constants/incidents.js')) {
        const mod = await import(pathToFileURL(file).href + '?strip=' + Date.now())
        const kept = mod.incidents.filter((i) => !JSON.stringify(i).includes(MARK))
        return { code: `export const incidents = ${JSON.stringify(kept)};`, map: null }
      }
      if (file.endsWith('/src/constants/now.js')) {
        const mod = await import(pathToFileURL(file).href + '?strip=' + Date.now())
        const clean = Object.fromEntries(
          Object.entries(mod.now).map(([k, v]) => [k, typeof v === 'string' && v.includes(MARK) ? '' : v])
        )
        return { code: `export const now = ${JSON.stringify(clean)};\nexport const nowNotes = ${JSON.stringify(mod.nowNotes)};`, map: null }
      }
      return null
    },
  }
}

// The commit this build was made from: short and full sha, the first line of the message (60
// characters at most) and the commit date. Shown in the footer until /api/deploy answers.
const git = (args, fallback = '') => {
  try {
    return execSync(`git ${args}`, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || fallback
  } catch {
    return fallback
  }
}
const subject = git('log -1 --pretty=%s', 'unknown')
const BUILD = {
  sha: git('rev-parse --short HEAD', 'unknown'),
  full: git('rev-parse HEAD'),
  message: subject.length > 60 ? `${subject.slice(0, 57)}...` : subject,
  date: git('log -1 --pretty=%cI'),
  builtAt: new Date().toISOString(),
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [stripDrafts(), sectionCode(), hexdump(), react()],
  define: {
    // Shown in the footer as "last deploy".
    __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 10)),
    __BUILD__: JSON.stringify(BUILD),
  },
  server: {
    // Local stand-ins for the nginx routes used in production.
    proxy: {
      '/api/github': { target: 'http://127.0.0.1:4002', rewrite: (p) => p.replace(/^\/api\/github/, '') },
      '/api/deploy': { target: 'http://127.0.0.1:4002', rewrite: () => '/deploy' },
      '/api/presence': { target: 'http://127.0.0.1:4004', rewrite: () => '/counts' },
      '/socket.io': { target: 'http://127.0.0.1:4004', ws: true },
      '/api/status': { target: 'http://127.0.0.1:4003', rewrite: () => '/status' },
      '/api/leetcode': { target: 'http://127.0.0.1:4001', rewrite: (p) => p.replace(/^\/api\/leetcode/, '') },
    },
  },
})
