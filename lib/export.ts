export function printReport(): void {
  if (typeof window === 'undefined') return
  document.body.classList.add('printing-report')
  const cleanup = () => {
    document.body.classList.remove('printing-report')
    window.removeEventListener('afterprint', cleanup)
  }
  window.addEventListener('afterprint', cleanup)
  window.setTimeout(() => {
    window.print()
    window.setTimeout(cleanup, 400)
  }, 60)
}

export function downloadTextFile(filename: string, content: string, type = 'application/json'): void {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function readFileAsDataUrl(file: File, maxBytes = 900_000): Promise<string> {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(new Error('That photo is quite large. Please choose one under 900KB so it fits in private storage.'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read that photo. Please try another one.'))
    reader.readAsDataURL(file)
  })
}
