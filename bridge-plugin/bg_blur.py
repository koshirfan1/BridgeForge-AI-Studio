import subprocess, sys
import cv2, numpy as np, torch, imageio_ffmpeg
from torchvision.models.detection import maskrcnn_resnet50_fpn_v2, MaskRCNN_ResNet50_FPN_V2_Weights

SRC, OUT = sys.argv[1], sys.argv[2]
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
model = maskrcnn_resnet50_fpn_v2(weights=MaskRCNN_ResNet50_FPN_V2_Weights.DEFAULT).eval().to(dev)

cap = cv2.VideoCapture(SRC)
fps = cap.get(cv2.CAP_PROP_FPS)
W, H = int(cap.get(3)), int(cap.get(4))
ff = subprocess.Popen([imageio_ffmpeg.get_ffmpeg_exe(), '-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-',
    '-i', SRC, '-map', '0:v', '-map', '1:a?', '-c:v', 'libx264', '-crf', '15',
    '-pix_fmt', 'yuv420p', '-c:a', 'copy', OUT], stdin=subprocess.PIPE)

def box(x, r):
    return cv2.boxFilter(x, -1, (2 * r + 1, 2 * r + 1))

def guided(guide, p, r=6, eps=1e-3):
    mi, mp = box(guide, r), box(p, r)
    a = (box(guide * p, r) - mi * mp) / (box(guide * guide, r) - mi * mi + eps)
    b = mp - a * mi
    return np.clip(box(a, r) * guide + box(b, r), 0, 1)

prev = None
n = 0
while True:
    ok, f = cap.read()
    if not ok:
        break
    t = torch.from_numpy(cv2.cvtColor(f, cv2.COLOR_BGR2RGB)).permute(2, 0, 1).float().div(255).to(dev)
    with torch.no_grad():
        r = model([t])[0]
    m = np.zeros((H, W), np.float32)
    for lab, score, mask in zip(r['labels'], r['scores'], r['masks']):
        if lab.item() == 1 and score.item() > 0.6:
            k = mask[0].cpu().numpy()
            # only the two large foreground people, not the child far behind
            if (k > 0.5).sum() > 0.08 * W * H:
                m = np.maximum(m, k)
    gray = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    m = guided(gray, m)
    if prev is not None:
        m = 0.7 * m + 0.3 * prev
    prev = m
    a = m[..., None]
    img = f.astype(np.float32)
    w = 1 - a
    bg = cv2.GaussianBlur(img * w, (0, 0), 6) / np.maximum(cv2.GaussianBlur(w, (0, 0), 6), 1e-3)[..., None]
    ff.stdin.write(np.clip(img * a + bg * (1 - a), 0, 255).astype(np.uint8).tobytes())
    n += 1
    if n % 50 == 0:
        print(n, flush=True)

ff.stdin.close()
ff.wait()
if ff.returncode:
    sys.exit('ffmpeg failed')
print('done', n, 'frames, ffmpeg exit', ff.returncode)
