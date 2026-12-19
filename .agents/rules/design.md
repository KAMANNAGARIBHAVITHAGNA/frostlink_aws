# FrostLink Crisp Web Delivery & Asset Rules

## Image Quality & Resolution
- **Export at 2× Retina resolution:** Every raster image rendered at `W` CSS pixels should be sourced at `>= 2× W` (for sprite cells displayed at `~510px`, target `>= 640px` per cell / `3200 × 2560` sheet).
- **Preferred formats:** Use **transparent WebP (quality 90–92)** or AVIF for photographic cutouts and product sheets; keep **SVG** for all logos, icons, and 2D vector illustrations so they stay infinitely sharp at any zoom.
- **Never upscale low-res images in CSS:** Always avoid stretching tiny raster assets into oversized containers. Set explicit dimensions and aspect ratios.

## Cutout & Enhancement Pipeline
1. **Background removal:** Use local `rembg` (`python` / `u2net` or `isnet-general-use`) to produce clean alpha cutouts with zero box edges, halos, or stray cast shadows.
2. **Upscaling / sharpening:** When source images are low-res, run local AI upscaling (`realesrgan-ncnn-vulkan -n realesrgan-x4plus` or Upscayl) before cutout, or multi-scale unsharp masking strictly inside the garment alpha mask.
3. **Web delivery:** Export final transparent sprite sheet as WebP (`quality=92`) and verify visually against a contrasting dark background before committing.
