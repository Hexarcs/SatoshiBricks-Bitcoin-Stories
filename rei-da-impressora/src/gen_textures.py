"""Gera as texturas 16x16 usadas pelo renderer voxel.

Tudo é desenhado em arrays numpy e salvo como PNG sem interpolação. As
texturas são propositalmente pequenas e limitadas a uma paleta curta para
manter o look Minecraft / pixel art.
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_TEXTURE_DIR = ROOT / "assets" / "textures"
SIZE = 16

Color = tuple[int, int, int]


def _rgb(value: int | str | Color) -> Color:
    if isinstance(value, tuple):
        return value
    if isinstance(value, str):
        value = value.lstrip("#")
        return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]
    return (value, value, value)


def _canvas(color: int | str | Color) -> np.ndarray:
    arr = np.empty((SIZE, SIZE, 3), dtype=np.int16)
    arr[:] = _rgb(color)
    return arr


def _noise(arr: np.ndarray, rng: np.random.Generator, amount: int) -> None:
    delta = rng.integers(-amount, amount + 1, size=(SIZE, SIZE, 1), dtype=np.int16)
    arr += delta


def _rect(
    arr: np.ndarray,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    color: int | str | Color,
    *,
    noise: int = 0,
    rng: np.random.Generator | None = None,
) -> None:
    """Pinta um retângulo inclusivo."""
    rgb = _rgb(color)
    arr[y0 : y1 + 1, x0 : x1 + 1] = rgb
    if noise and rng is not None:
        patch = arr[y0 : y1 + 1, x0 : x1 + 1]
        patch += rng.integers(-noise, noise + 1, size=patch.shape, dtype=np.int16)


def _frame(arr: np.ndarray, color: int | str | Color) -> None:
    rgb = _rgb(color)
    arr[0, :] = rgb
    arr[-1, :] = rgb
    arr[:, 0] = rgb
    arr[:, -1] = rgb


def _bevel(arr: np.ndarray, light: str, dark: str) -> None:
    arr[0, :] = _rgb(light)
    arr[:, 0] = _rgb(light)
    arr[-1, :] = _rgb(dark)
    arr[:, -1] = _rgb(dark)


def _printer_body(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#2B2F39")
    _noise(a, rng, 5)
    _frame(a, "#191C23")
    # Painel frontal com duas seções.
    _rect(a, 2, 2, 13, 7, "#343946", noise=4, rng=rng)
    _rect(a, 2, 9, 13, 13, "#303541", noise=4, rng=rng)
    _rect(a, 2, 8, 13, 8, "#171A21")
    _rect(a, 3, 9, 12, 9, "#474D5C")
    # Grade de ventilação.
    for x in range(4, 12, 2):
        _rect(a, x, 11, x, 13, "#1A1D24")
    _rect(a, 3, 11, 3, 13, "#454B59")
    # Parafusos.
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        _rect(a, x, y, x, y, "#8490A3")
    _rect(a, 12, 4, 12, 4, "#52D6A1")
    return a


def _printer_top(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#AEB5C2")
    _noise(a, rng, 5)
    _bevel(a, "#D6DCE6", "#707887")
    _rect(a, 1, 1, 14, 14, "#B8BFCA", noise=3, rng=rng)
    _rect(a, 7, 1, 8, 14, "#949CAB")
    _rect(a, 1, 7, 14, 8, "#959DAB")
    _rect(a, 2, 2, 6, 6, "#C9D0DA")
    _rect(a, 9, 9, 13, 13, "#A3ABB9")
    _rect(a, 3, 12, 5, 13, "#53C9B4")
    _rect(a, 11, 3, 12, 3, "#616978")
    return a


def _paper_block(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#EDE8D8")
    _noise(a, rng, 4)
    _bevel(a, "#FFFDF2", "#C7C0AD")
    for y in (4, 10):
        _rect(a, 1, y, 14, y, "#D7D0BD")
        _rect(a, 1, y + 1, 14, y + 1, "#F5F0E2")
    # Canto dobrado.
    _rect(a, 11, 1, 14, 4, "#D9D2BF")
    _rect(a, 12, 1, 14, 1, "#C1B9A6")
    _rect(a, 14, 2, 14, 4, "#C1B9A6")
    # Grão de papel.
    for _ in range(12):
        x = int(rng.integers(1, 15))
        y = int(rng.integers(1, 15))
        a[y, x] = _rgb("#DCD5C2")
    return a


def _crown_gold(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#F2C244")
    _noise(a, rng, 6)
    _frame(a, "#8D5B13")
    _rect(a, 1, 1, 14, 2, "#FFE38B")
    _rect(a, 1, 13, 14, 14, "#B57A19")
    # Facetas verticais.
    for x in (3, 6, 9, 12):
        _rect(a, x, 1, x, 14, "#FFD86A")
    for x in (4, 8, 11):
        _rect(a, x, 2, x, 13, "#D89A25")
    # Gema central.
    _rect(a, 7, 6, 8, 8, "#D93C3C")
    _rect(a, 7, 6, 7, 6, "#FF9C86")
    _rect(a, 8, 8, 8, 8, "#8B2020")
    return a


def _led(rng: np.random.Generator, core: str, edge: str, hot: str) -> np.ndarray:
    a = _canvas(edge)
    _noise(a, rng, 3)
    _frame(a, "#111318")
    # Núcleo luminoso em forma de bloco arredondado.
    _rect(a, 3, 3, 12, 12, core)
    _rect(a, 4, 4, 11, 11, core)
    _rect(a, 1, 6, 2, 9, core)
    _rect(a, 13, 6, 14, 9, core)
    _rect(a, 6, 1, 9, 2, core)
    _rect(a, 6, 13, 9, 14, core)
    _rect(a, 6, 6, 9, 9, hot)
    _rect(a, 7, 7, 8, 8, "#FFFFFF")
    return a


def _stone_floor(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#424A5C")
    _noise(a, rng, 5)
    # Quatro lajotas de 8x8 com rejunte escuro.
    _rect(a, 0, 0, 15, 0, "#252B36")
    _rect(a, 0, 8, 15, 8, "#252B36")
    _rect(a, 0, 0, 0, 15, "#252B36")
    _rect(a, 8, 0, 8, 15, "#252B36")
    _rect(a, 2, 2, 6, 6, "#4D566B", noise=3, rng=rng)
    _rect(a, 10, 2, 14, 6, "#3B4355", noise=3, rng=rng)
    _rect(a, 2, 10, 6, 14, "#3C4455", noise=3, rng=rng)
    _rect(a, 10, 10, 14, 14, "#4A5368", noise=3, rng=rng)
    _rect(a, 1, 1, 1, 14, "#5D667A")
    _rect(a, 9, 1, 9, 14, "#596276")
    # Rachaduras e brilho.
    for _ in range(8):
        x = int(rng.integers(1, 15))
        y = int(rng.integers(1, 15))
        a[y, x] = _rgb("#2E3543")
    return a


def _character_body(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#6240A6")
    _noise(a, rng, 4)
    _bevel(a, "#8F73D0", "#342157")
    # Tecido real com faixa de ouro.
    _rect(a, 1, 10, 14, 12, "#D9A62E")
    _rect(a, 1, 10, 14, 10, "#F4CF63")
    _rect(a, 7, 10, 8, 12, "#8A5A12")
    _rect(a, 3, 2, 3, 8, "#7655BC")
    _rect(a, 12, 2, 12, 8, "#4B2E85")
    return a


def _character_head(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#D7A171")
    _noise(a, rng, 4)
    _bevel(a, "#EFC49B", "#9D6A45")
    _rect(a, 1, 1, 14, 4, "#B97B4D")
    _rect(a, 2, 1, 13, 2, "#C98A5A")
    _rect(a, 3, 9, 6, 11, "#E8B789")
    _rect(a, 10, 9, 12, 11, "#E8B789")
    _rect(a, 1, 12, 14, 12, "#C4885B")
    for _ in range(5):
        x = int(rng.integers(2, 14))
        y = int(rng.integers(5, 13))
        a[y, x] = _rgb("#C58B5F")
    return a


def _leaf_green(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#4E9E50")
    _noise(a, rng, 6)
    _frame(a, "#246332")
    _rect(a, 2, 5, 13, 10, "#5DBB62", noise=5, rng=rng)
    a[7, 2:14] = _rgb("#87D97B")
    a[3, 5:7] = _rgb("#A5E98E")
    a[11, 9:13] = _rgb("#3B7E40")
    a[5, 4] = _rgb("#C6F7A3")
    a[9, 12] = _rgb("#2D6A35")
    return a


def _royal_red(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#7D1F35")
    _noise(a, rng, 5)
    _bevel(a, "#B74655", "#4A1020")
    for x in (3, 7, 11):
        _rect(a, x, 1, x, 14, "#9A2B42")
        _rect(a, x + 1, 1, x + 1, 14, "#66182B")
    _rect(a, 1, 1, 14, 1, "#C45A64")
    _rect(a, 1, 14, 14, 14, "#4D1220")
    for _ in range(8):
        x = int(rng.integers(1, 15))
        y = int(rng.integers(1, 15))
        a[y, x] = _rgb("#5E1527")
    return a


def _screen_cyan(rng: np.random.Generator) -> np.ndarray:
    a = _canvas("#0B2930")
    _noise(a, rng, 3)
    _frame(a, "#061318")
    for y in range(2, 15, 2):
        _rect(a, 2, y, 13, y, "#123D43")
    _rect(a, 3, 4, 7, 4, "#4DEFE0")
    _rect(a, 3, 6, 12, 6, "#1BB5AD")
    _rect(a, 3, 8, 9, 8, "#34D8CB")
    _rect(a, 3, 11, 10, 11, "#1B827E")
    _rect(a, 12, 10, 13, 13, "#52F6E5")
    return a


TEXTURE_BUILDERS = {
    "printer_body": _printer_body,
    "printer_top": _printer_top,
    "led_green": lambda rng: _led(rng, "#39F090", "#0E5D3B", "#B6FFD9"),
    "led_red": lambda rng: _led(rng, "#FF4238", "#6F1618", "#FFD0B8"),
    "paper_block": _paper_block,
    "crown_gold": _crown_gold,
    "stone_floor": _stone_floor,
    "character_body": _character_body,
    "character_head": _character_head,
    "leaf_green": _leaf_green,
    "royal_red": _royal_red,
    "screen_cyan": _screen_cyan,
}

REQUIRED_TEXTURES = (
    "printer_body",
    "printer_top",
    "led_green",
    "led_red",
    "paper_block",
    "crown_gold",
    "stone_floor",
    "character_body",
    "character_head",
)


def build_texture(name: str, seed: int | None = None) -> np.ndarray:
    if name not in TEXTURE_BUILDERS:
        raise KeyError(f"textura desconhecida: {name}")
    rng = np.random.default_rng(20261126 + (seed if seed is not None else sum(map(ord, name))))
    arr = TEXTURE_BUILDERS[name](rng)
    return np.clip(arr, 0, 255).astype(np.uint8)


def generate_textures(
    out_dir: str | Path = DEFAULT_TEXTURE_DIR,
    *,
    force: bool = True,
    verbose: bool = False,
) -> dict[str, Path]:
    """Gera todas as texturas e devolve {nome: path}."""
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    paths: dict[str, Path] = {}
    for name in TEXTURE_BUILDERS:
        path = out / f"{name}.png"
        if force or not path.exists():
            arr = build_texture(name)
            Image.fromarray(arr, mode="RGB").save(path)
            if verbose:
                print(f"[textures] {path}")
        paths[name] = path
    return paths


def ensure_textures(texture_dir: str | Path = DEFAULT_TEXTURE_DIR) -> dict[str, Path]:
    """Garante que todas as texturas existam, sem reescrever as presentes."""
    return generate_textures(texture_dir, force=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="Gera as texturas 16x16 do projeto.")
    parser.add_argument("--out", default=str(DEFAULT_TEXTURE_DIR), help="diretório de saída")
    parser.add_argument(
        "--keep-existing",
        action="store_true",
        help="não reescreve texturas já presentes",
    )
    args = parser.parse_args()
    paths = generate_textures(args.out, force=not args.keep_existing, verbose=True)
    print(f"OK: {len(paths)} texturas em {Path(args.out).resolve()}")


if __name__ == "__main__":
    main()
