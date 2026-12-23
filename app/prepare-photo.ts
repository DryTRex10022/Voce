export async function prepare(file: File) {
  const image = await createImageBitmap(file)
  const canvas = document.createElement('canvas'),
    scale = Math.min(1, 1500 / Math.max(image.width, image.height))
  canvas.width = Math.max(1, Math.round(image.width * scale))
  canvas.height = Math.max(1, Math.round(image.height * scale))
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject()), 'image/jpeg', 0.86),
  )
  const src = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')
  return { src, file: new File([blob], 'board.jpg', { type: 'image/jpeg' }) }
}
