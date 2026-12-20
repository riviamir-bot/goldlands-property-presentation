/** Recolors a project logo for the dark Gold View look: dark ink becomes ivory, light or colored ink becomes gold, transparency is kept. Works for any logo, so a new project needs no extra asset. */
const IVORY: [number, number, number] = [238, 226, 190];
const GOLD: [number, number, number] = [217, 172, 78];

const smooth = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export function toLightPixel(r: number, g: number, b: number, a: number): [number, number, number, number] {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  // Near-white pixels are a paper background, not ink.
  const alpha = a * (1 - smooth(238, 252, Math.min(r, g, b)));
  const k = smooth(105, 150, lum);
  return [
    Math.round(IVORY[0] + (GOLD[0] - IVORY[0]) * k),
    Math.round(IVORY[1] + (GOLD[1] - IVORY[1]) * k),
    Math.round(IVORY[2] + (GOLD[2] - IVORY[2]) * k),
    Math.round(alpha),
  ];
}

const cache = new Map<string, Promise<string>>();

/** Light version of the logo at `src` as a data URL (cached). Rejects when the image cannot be read. */
export function makeLightLogo(src: string): Promise<string> {
  let job = cache.get(src);
  if (!job) {
    job = new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("no canvas");
          ctx.drawImage(img, 0, 0);
          const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const px = data.data;
          for (let i = 0; i < px.length; i += 4) {
            const [r, g, b, a] = toLightPixel(px[i], px[i + 1], px[i + 2], px[i + 3]);
            px[i] = r;
            px[i + 1] = g;
            px[i + 2] = b;
            px[i + 3] = a;
          }
          ctx.putImageData(data, 0, 0);
          resolve(canvas.toDataURL("image/png"));
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error("logo not found"));
      img.src = src;
    });
    cache.set(src, job);
  }
  return job;
}
