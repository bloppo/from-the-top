export function createWorker() {
  return new Worker(new URL('./sheetLayout.worker.ts',import.meta.url),{type:'module'})
}
