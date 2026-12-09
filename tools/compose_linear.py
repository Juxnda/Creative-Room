"""Combina las capas horneadas en lineal: final = albedo * luz + brillo propio.

La luz se limpia con el denoiser de Intel (filtro de mapas de luz) y se rellenan los bordes
de cada isla UV antes de escalarla, para que no aparezcan líneas oscuras entre piezas.
La salida es EXR lineal; Blender aplica después su gestión de color (AgX) al guardarla.

Uso: python3 compose_linear.py <carpeta_raw> <carpeta_salida>
"""
import os
import sys

os.environ["OPENCV_IO_ENABLE_OPENEXR"] = "1"
import cv2  # noqa: E402
import numpy as np  # noqa: E402
import OpenEXR  # noqa: E402
import pyoidn  # noqa: E402


def read_exr(path):
    with OpenEXR.File(path) as f:
        ch = f.channels()
        px = ch["RGBA"].pixels[..., :3] if "RGBA" in ch else ch["RGB"].pixels
    return np.ascontiguousarray(px.astype(np.float32))


def write_exr(path, rgb):
    header = {"compression": OpenEXR.ZIP_COMPRESSION, "type": OpenEXR.scanlineimage}
    with OpenEXR.File(header, {"RGB": rgb.astype(np.float16)}) as f:
        f.write(path)


def denoise(img):
    dev = pyoidn.Device()
    dev.commit()
    flt = pyoidn.Filter(dev, "RTLightmap")
    out = np.zeros_like(img)
    flt.set_image(pyoidn.OIDN_IMAGE_COLOR, img, pyoidn.OIDN_FORMAT_FLOAT3)
    flt.set_image(pyoidn.OIDN_IMAGE_OUTPUT, out, pyoidn.OIDN_FORMAT_FLOAT3)
    flt.set_bool("hdr", True)
    flt.commit()
    flt.execute()
    flt.release()
    dev.release()
    return out


def dilate(img, mask, iterations=12):
    """Extiende los píxeles válidos hacia los vacíos (relleno de márgenes)."""
    img = img.copy()
    m = mask.astype(np.float32)
    k = np.ones((3, 3), np.float32)
    for _ in range(iterations):
        if m.min() > 0:
            break
        s = cv2.filter2D(img * m[..., None], -1, k, borderType=cv2.BORDER_REPLICATE)
        c = cv2.filter2D(m, -1, k, borderType=cv2.BORDER_REPLICATE)
        fill = (m == 0) & (c > 0)
        img[fill] = s[fill] / c[fill][..., None]
        m = np.where(fill, 1.0, m)
    return img


def compose(raw, out, unit, mode):
    alb = read_exr(os.path.join(raw, f"{unit}_albedo.exr"))
    light = read_exr(os.path.join(raw, f"{unit}_light_{mode}.exr"))
    lmask = light.max(axis=2) > 1e-7
    light = denoise(light)
    light = dilate(light, lmask, iterations=16)
    h, w = alb.shape[:2]
    light = np.maximum(cv2.resize(light, (w, h), interpolation=cv2.INTER_LINEAR), 0)
    col = alb * light
    ep = os.path.join(raw, f"{unit}_emit_{mode}.exr")
    if os.path.exists(ep):
        col = col + read_exr(ep)
    amask = alb.max(axis=2) > 1e-7
    col = dilate(col, amask, iterations=8)
    os.makedirs(out, exist_ok=True)
    path = os.path.join(out, f"{unit}_{mode}.exr")
    write_exr(path, col)
    return path


if __name__ == "__main__":
    raw, out = sys.argv[1], sys.argv[2]
    units = sorted({f.rsplit("_albedo", 1)[0] for f in os.listdir(raw) if f.endswith("_albedo.exr")})
    for u in units:
        for m in ("night", "day"):
            if os.path.exists(os.path.join(raw, f"{u}_light_{m}.exr")):
                print(compose(raw, out, u, m))
