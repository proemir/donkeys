import type { Scheduler } from '@donkeys/shared'

/**
 * Web Worker içinde çalışan zamanlayıcı. Arka plandaki sekmede ana iş parçacığının
 * setInterval'ı saniyede 1'e (sonra dakikada 1'e) düşer; worker zamanlayıcısı düşmez.
 * Host sekmesi arka plana alınınca oyun donmasın diye kullanılır.
 */
export const workerScheduler: Scheduler = (callback, ms) => {
  const code = `let t;onmessage=(e)=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}`
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  const worker = new Worker(url)
  URL.revokeObjectURL(url)
  worker.onmessage = callback
  worker.postMessage(ms)
  return () => {
    worker.postMessage(0)
    worker.terminate()
  }
}
