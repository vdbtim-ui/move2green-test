"""One studio background for every listing photo: fixed size and ground line."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H = 1600, 1000
GROUND_Y = 872            # where the tyres touch the floor
MAX_W, MAX_H = 1390, 720  # the car never grows beyond this box

def achtergrond():
    y = np.linspace(0, 1, H)[:, None]
    top, horizon, floor = np.array([255, 255, 255.]), np.array([246, 245, 243.]), np.array([228, 225, 220.])
    col = np.where(y[..., None] < 0.62, top + (horizon - top) * (y[..., None] / 0.62),
                   horizon + (floor - horizon) * ((y[..., None] - 0.62) / 0.38))
    img = np.repeat(col, W, axis=1)
    xx, yy = np.meshgrid(np.linspace(-1, 1, W), np.linspace(-1, 1, H))
    glow = np.clip(1 - (xx ** 2 * 1.1 + (yy + 0.15) ** 2 * 1.6), 0, 1)[..., None]
    img = img + (255 - img) * glow * 0.55
    return Image.fromarray(img.round().astype(np.uint8), 'RGB')

def schaduw(car_w, cx):
    s = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(s)
    d.ellipse([cx - car_w * 0.52, GROUND_Y - 34, cx + car_w * 0.52, GROUND_Y + 40], fill=70)
    s = s.filter(ImageFilter.GaussianBlur(30))
    t = Image.new('L', (W, H), 0)
    ImageDraw.Draw(t).ellipse([cx - car_w * 0.42, GROUND_Y - 34, cx + car_w * 0.42, GROUND_Y + 6], fill=110)
    t = t.filter(ImageFilter.GaussianBlur(14))
    return Image.fromarray(np.maximum(np.array(s), np.array(t)), 'L')
