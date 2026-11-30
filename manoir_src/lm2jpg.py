# EXR (lumière cuite) -> JPG sRGB débruité (OIDN) : v = (lin / SCALE) ** (1/2.2). Dans three : lightMapIntensity = SCALE * k * π
import bpy, numpy as np, sys, os
from PIL import Image, ImageFilter
import oidn
SCALE = 8.0
def convert(src, dst):
    img = bpy.data.images.load(src); w, h = img.size
    a = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[..., :3]
    a = np.flipud(a); bpy.data.images.remove(img)
    v = np.ascontiguousarray(np.clip(a / SCALE, 0, 1) ** (1 / 2.2), dtype=np.float32)
    out = np.zeros_like(v)
    d = oidn.NewDevice(); oidn.CommitDevice(d)
    f = oidn.NewFilter(d, 'RT')
    oidn.SetSharedFilterImage(f, 'color', v, oidn.FORMAT_FLOAT3, w, h)
    oidn.SetSharedFilterImage(f, 'output', out, oidn.FORMAT_FLOAT3, w, h)
    oidn.CommitFilter(f); oidn.ExecuteFilter(f)
    oidn.ReleaseFilter(f); oidn.ReleaseDevice(d)
    # les pixels hors îlots (noirs) restent noirs ; on garde la valeur débruitée ailleurs
    out = np.where(v.sum(-1, keepdims=True) > 0, out, v)
    im = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
    im.save(dst, quality=90)
    print(dst, w, h, round(float(a.max()), 2), round(float(np.percentile(a, 95)), 2))
if __name__ == '__main__':
    src_dir, dst_dir = sys.argv[1], sys.argv[2]
    for fn in sorted(os.listdir(src_dir)):
        if fn.startswith('lm_') and fn.endswith('.exr'): convert(os.path.join(src_dir, fn), os.path.join(dst_dir, fn[:-4] + '.jpg'))
