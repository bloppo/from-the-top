export function createImageWorker() {
  return new Worker(new URL('./imageGeneration.worker.ts',import.meta.url),{type:'module'})
}
