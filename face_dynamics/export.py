"""Export a small numeric table for the browser and a self-contained HTML report."""
import base64
import json

from .common import ROOT
from .pilot import STARTS


def export(recording, dest):
    """No web server, CDNs, tracking code, network calls or remote uploads."""
    first = STARTS[0]
    modes = ["current", "previous", "three_samples"]
    source = {
        "first": first,
        "y": recording["measured"][first:].round(10).tolist(),
        "pred": [recording["pred"][key].round(10).tolist() for key in modes],
        "delta": recording["delta"].round(12).tolist(),
    }
    prefix = "window.RECORDING="
    raw = json.dumps(source, separators=(",", ":"))
    (dest / "results" / "explorer.js").write_text(prefix + raw + ";\n", encoding="utf-8")
    # The standalone copy embeds exactly the 200 displayed test frames, without transcoding.
    source["images"] = [
        "data:image/png;base64," + base64.b64encode(
            (ROOT / "data" / "128img" / f"{i + first}.png").read_bytes()
        ).decode("ascii")
        for i in range(len(source["y"]))
    ]
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    tag = '<script src="results/explorer.js"></script>'
    if html.count(tag) != 1:
        raise ValueError("Missing data include in index.html")
    code = (ROOT / "interaction.js").read_text(encoding="utf-8")
    html = html.replace('<script src="interaction.js"></script>', f"<script>{code}</script>")
    inline = prefix + json.dumps(source, separators=(",", ":")) + ";"
    (dest / "explorer.html").write_text(html.replace(tag, f"<script>{inline}</script>"),
                                        encoding="utf-8")
