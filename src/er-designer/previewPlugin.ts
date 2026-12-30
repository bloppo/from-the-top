import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { formTemplate, pageTemplate } from './reactTemplates.ts'

// Compile only fixed templates. Model values enter through the runtime API.
export function erPreviewPlugin(): Plugin {
  const id = fileURLToPath(new URL('./__preview__.tsx', import.meta.url)).replaceAll('\\', '/')
  return {
    name: 'er-preview',
    enforce: 'pre',
    resolveId(source) {
      if (source === 'virtual:er-preview') return id
    },
    load(source) {
      if (source !== id) return
      return [
        "import { useEffect, useRef, useState } from 'react'",
        'export function createERPage({ fields, title, columns, grants, lookup, listRows, getRow, saveRow, deleteRow }) {',
        'const __Table__Form = (() => {',
        formTemplate.replace('export default function', 'function'),
        'return __Table__Form })()',
        pageTemplate.replace(/^import .*$/gm, '').replace('export default function', 'function'),
        'return __Table__Page }',
      ].join('\n')
    },
  }
}
