"""Face-on views used to demonstrate linked switches."""

import numpy as np
from PIL import Image

for finish in ["brass", "black"]:
    for state in ["", "lit"]:
        path = "front" + finish + state
        data = np.asarray(Image.open("/tmp/" + path + ".png"), dtype="f")
        if state:
            region = data[:152]
            values = np.clip((region[:, :, 1] - 194) / 49, 0, 1)
            region[:, :, 1] *= 0.674 + 0.286 * values
            region[:, :, 2] *= 0.146 + 0.43 * values**3
        Image.fromarray(data.clip(0, 255).astype("uint8")).save(
            "site/images/" + path + ".webp", quality=89, method=6
        )
