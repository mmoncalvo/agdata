/** Alcanza para reconocer la máquina y pesa unos 100 KB, para que los listados carguen bien en el campo. */
const MAX_SIDE = 900;

/** Achica la foto y la pasa a JPG. Al redibujarla se pierden los datos ocultos del celular, como la ubicación. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('No pudimos leer esa imagen. Probá con una foto JPG o PNG.');
  });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d')!;
  // JPG no tiene transparencia: sin fondo, un PNG transparente quedaría negro.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No pudimos procesar esa imagen.'))), 'image/jpeg', 0.8),
  );
}
