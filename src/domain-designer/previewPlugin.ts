import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { components } from './componentGenerator.ts'
import { formFile } from './formGenerator.ts'

// Only fixed generator templates pass through Vite. Model values are runtime data.
export function previewPlugin(): Plugin {
  const id = fileURLToPath(new URL('./__preview__.tsx', import.meta.url)).replaceAll('\\', '/')
  return {
    name: 'domain-designer-preview',
    enforce: 'pre',
    resolveId(source) {
      if (source === 'virtual:designer-preview') return id
    },
    load(source) {
      if (source !== id) return
      // Join the module bodies in a closure with an isolated API for each preview.
      const bodies = [...components(), formFile()].map(file => file.content
        .replace(/^import .*$/gm, '')
        .replace(/^export (default )?/gm, '')
        .replace('Command completed.', 'Command simulated. No business logic ran.'))
      return [
        "import { useState, useEffect, useRef } from 'react'",
        'export function createPreview({ project, resources, label, api }) {',
        ...bodies, 'return App', '}',
      ].join('\n')
    },
  }
}
