import type { jsPDF } from 'jspdf'
import { Capacitor } from '@capacitor/core'

export async function saveFile(blob: Blob, name: string) {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')
  const path = crypto.randomUUID() + '-' + name
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const chunks: string[] = []
  for (let offset = 0; offset < bytes.length; offset += 0x8000)
    chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 0x8000)))
  const out = await Filesystem.writeFile({
    path,
    data: btoa(chunks.join('')),
    directory: Directory.Cache,
  })
  try {
    await Share.share({ url: out.uri })
  } finally {
    await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined)
  }
}

export async function savePDF(doc: jsPDF, name: string) {
  await saveFile(new Blob([doc.output('arraybuffer')], { type: 'application/pdf' }), name)
}
