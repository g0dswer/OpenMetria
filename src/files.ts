import type { jsPDF } from 'jspdf'
import { Capacitor } from '@capacitor/core'
export async function savePDF(doc: jsPDF, name: string) {
  if (!Capacitor.isNativePlatform()) {
    doc.save(name)
    return
  }
  const { Filesystem, Directory } = await import('@capacitor/filesystem')
  const { Share } = await import('@capacitor/share')
  const path = crypto.randomUUID() + '-' + name
  const out = await Filesystem.writeFile({
    path,
    data: doc.output('datauristring').split(',')[1],
    directory: Directory.Cache,
  })
  try {
    await Share.share({ url: out.uri })
  } finally {
    await Filesystem.deleteFile({ path, directory: Directory.Cache })
  }
}
