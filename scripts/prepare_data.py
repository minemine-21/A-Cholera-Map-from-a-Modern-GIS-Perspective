"""Build static map assets from Robin Wilson's Snow GIS package."""
import argparse
import hashlib
import json
from pathlib import Path

import shapefile
from PIL import Image
from pyproj import CRS

ROOT = Path(__file__).resolve().parents[1] / "public"
W = [529100, 180600, 529850, 181400]


def save(name, value):
    path = ROOT / "data" / (name + ".json")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf8")


def points(folder, source, prefix, expected):
    base = folder / source
    if not CRS.from_wkt(base.with_suffix(".prj").read_text()).equals(CRS.from_epsg(27700)):
        raise ValueError(f"{source}: expected British National Grid")
    result = []
    seen = set()
    with shapefile.Reader(str(base)) as reader:
        for i, shape in enumerate(reader.iterShapes()):
            x, y = shape.points[0]
            if shape.shapeType != 1 or (x, y) in seen or not (W[0] <= x <= W[2] and W[1] <= y <= W[3]):
                raise ValueError(f"{source} record {i + 1}: invalid location")
            seen.add((x, y))
            row = dict(x=x, y=y, id=f"{prefix}{i+1:03}" if prefix == "D" else f"{prefix}{i+1:02}")
            if prefix == "D":
                row["count"] = reader.record(i)["Count"]
                if not isinstance(row["count"], int) or row["count"] < 1:
                    raise ValueError(f"{source} record {i+1}: invalid Count")
            elif i == 0:
                row["name"] = "Broad Street"
            result.append(row)
    if len(result) != expected:
        raise ValueError(f"{source}: unexpected feature count")
    return result


def main(folder):
    deaths = points(folder, "Cholera_Deaths", "D", 250)
    if sum(p["count"] for p in deaths) != 489:
        raise ValueError("Cholera_Deaths: unexpected Count total")
    save("deaths", deaths)
    save("pumps", points(folder, "Pumps", "P", 8))
    image_path = folder / "OSMap_Grayscale.tif"
    with Image.open(image_path) as image:
        width, height = image.size
        rgba = image.convert("RGBA")
        rgba.putalpha(image.point(lambda i: 0 if i == 255 else 255, mode="L"))
        (ROOT / "maps").mkdir(exist_ok=True)
        rgba.save(ROOT / "maps/osmap-grayscale.png")
    dx, _, _, dy, x, y = map(float, image_path.with_suffix(".tfw").read_text().split())
    left, top = x - dx / 2, y - dy / 2
    files = [folder / (base + ext) for base in ["Pumps", "Cholera_Deaths"] for ext in [".shp", ".shx", ".dbf", ".prj"]]
    save("meta", dict(schemaVersion=1, crs="EPSG:27700", studyExtent=W,
         raster=dict(extent=[left, top+height*dy, left+width*dx, top], width=width, height=height,
                     path="maps/osmap-grayscale.png", source=image_path.name),
         attribution="Contains Ordnance Survey data © Crown copyright and database right 2013",
         source="Robin Wilson · Snow GIS", sha256={p.name: hashlib.sha256(p.read_bytes()).hexdigest()
         for p in files + [image_path, image_path.with_suffix(".tfw")]}))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    main(parser.parse_args().source)