/**
 * Redimensiona una imagen (PNG, JPG o SVG) en el navegador usando <canvas>
 * a un máximo de 300 px de alto, conservando la transparencia, y la exporta
 * como Data URL PNG base64 menor a 150 KB para Firestore.
 */
export async function compressLogoToBase64(
  file: File,
  maxBytes = 150 * 1024
): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const allowedExts = ['png', 'jpg', 'jpeg', 'svg'];

  if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
    throw new Error('Formato no compatible. Use únicamente imágenes PNG, JPG o SVG.');
  }

  const isSvg = file.type === 'image/svg+xml' || ext === 'svg';

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });

  // Si es SVG sin dimensiones explícitas, extraer proporción del viewBox como respaldo
  let svgAspectRatio = 1;
  if (isSvg) {
    try {
      const text = await file.text();
      const vbMatch = text.match(/viewBox=["']\s*[\d.\-]+\s+[\d.\-]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vbMatch) {
        const w = parseFloat(vbMatch[1]);
        const h = parseFloat(vbMatch[2]);
        if (w > 0 && h > 0) svgAspectRatio = w / h;
      }
    } catch {
      // Ignorar si falla lectura de texto
    }
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
    image.src = dataUrl;
  });

  let srcWidth = img.naturalWidth || img.width;
  let srcHeight = img.naturalHeight || img.height;
  if (!srcWidth || !srcHeight) {
    srcHeight = 300;
    srcWidth = Math.max(1, Math.round(300 * svgAspectRatio));
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el procesador de imágenes.');
  }

  // Máximo 300 px de alto, escalando hacia abajo si sigue excediendo 150 KB en PNG
  const heightSteps = [300, 240, 190, 150, 120, 90];

  for (const maxH of heightSteps) {
    const scale = Math.min(1, maxH / srcHeight);
    const targetH = Math.max(1, Math.round(srcHeight * scale));
    const targetW = Math.max(1, Math.round(srcWidth * scale));
    canvas.width = targetW;
    canvas.height = targetH;

    ctx.clearRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const pngBase64 = canvas.toDataURL('image/png');
    if (pngBase64.length <= maxBytes) {
      return pngBase64;
    }
  }

  throw new Error('La imagen es muy grande, use una más liviana');
}
