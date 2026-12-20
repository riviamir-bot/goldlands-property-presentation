import { useEffect, useState } from "react";

/** Natural size of an image once it has loaded; a 16:10 guess until then. */
export function useImageSize(src: string | undefined) {
  const [size, setSize] = useState({ width: 1600, height: 1000 });
  useEffect(() => {
    if (!src) return;
    let alive = true;
    const img = new Image();
    img.onload = () => alive && img.naturalWidth > 0 && setSize({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src]);
  return size;
}
