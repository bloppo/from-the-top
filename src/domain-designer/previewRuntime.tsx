import { useState } from 'react'
import { createPreview } from 'virtual:designer-preview'
import { createPreviewApi } from './previewApi'
import type { PreviewResource } from './types'

export default function PreviewRuntime({ project, resources }: { project: string; resources: PreviewResource[] }) {
  const [Application] = useState(() => createPreview({
    project, resources, api: createPreviewApi(resources),
    label: name => name.charAt(0).toUpperCase() + name.slice(1).replace(/([a-z0-9])([A-Z])/g, '$1 $2').trim(),
  }))
  return <Application />
}
