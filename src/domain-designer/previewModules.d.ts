declare module 'virtual:designer-preview' {
  export function createPreview(options: {
    project: string
    resources: import('./types').PreviewResource[]
    label: (name: string) => string
    api: ReturnType<typeof import('./previewApi').createPreviewApi>
  }): import('react').ComponentType
}
