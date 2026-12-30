declare module 'virtual:er-preview' {
  export function createERPage(api: ReturnType<typeof import('./previewApi').createPreviewApi>):
    import('react').ComponentType<{ permissions: readonly string[] }>
}
