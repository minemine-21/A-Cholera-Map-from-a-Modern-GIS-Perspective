"""Translation-corrected pointwise CSR envelopes in the prepared study window."""
import json
import numpy as np
from prepare_data import ROOT, save

meta = json.loads((ROOT / "data/meta.json").read_text(encoding="utf8"))
extent = meta["studyExtent"]
n = len(json.loads((ROOT / "data/deaths.json").read_text(encoding="utf8")))
size = np.subtract(extent[2:], extent[:2])
area = np.prod(size)
rng = np.random.default_rng(1854)
radii = np.arange(5, 201, 5)
a, b = np.triu_indices(n, 1)
curves = []
for _ in range(199):
    points = rng.uniform(extent[:2], extent[2:], (n, 2))
    delta = np.abs(points[a] - points[b])
    distance = np.linalg.norm(delta, axis=1)
    order = distance.argsort()
    weights = 1 / np.prod(size - delta[order], axis=1)
    sums = np.r_[0, weights.cumsum()][np.searchsorted(distance[order], radii, side="right")]
    curves.append(2 * float(area)**2 * sums / (n*(n-1)))
k = np.array(curves)
def envelope(values):
    return np.quantile(values, [.025, .975], axis=0, method="linear").tolist()
save("csr", dict(extent=extent, n=n, seed=1854, replicates=199, algorithm="translation-v1",
                 quantile="linear", radiiM=radii.tolist(), K=envelope(k), L=envelope(np.sqrt(k/np.pi)-radii)))