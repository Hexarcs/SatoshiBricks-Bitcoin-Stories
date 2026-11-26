"""Renderer voxel 3D em Python puro.

O renderer é ortográfico (mais legível e crocante que perspectiva para voxel
art), com câmera orbital, painter's algorithm, backface culling e shading por
face. As texturas 16x16 definem as paletas e cada cubo recebe uma pequena
variação determinística derivada do pixel da textura.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np
from PIL import Image, ImageDraw

from .gen_textures import DEFAULT_TEXTURE_DIR, TEXTURE_BUILDERS, ensure_textures

Vec3 = tuple[float, float, float]
Color = tuple[int, int, int]


# ---------------------------------------------------------------------------
# Tipos de cena


@dataclass(frozen=True, slots=True)
class Cube:
    """Um cubo/paralelepípedo alinhado aos eixos.

    x, y, z são o canto mínimo. sx/sy/sz permitem caixas finas (papel,
    carpetes, telas). Um cubo tradicional é (x, y, z, textura).
    """

    x: float
    y: float
    z: float
    texture: str
    sx: float = 1.0
    sy: float = 1.0
    sz: float = 1.0

    @classmethod
    def from_any(cls, value: "Cube | Sequence") -> "Cube":
        if isinstance(value, Cube):
            return value
        if len(value) == 4:
            x, y, z, texture = value
            return cls(float(x), float(y), float(z), str(texture))
        if len(value) == 7:
            x, y, z, texture, sx, sy, sz = value
            return cls(float(x), float(y), float(z), str(texture), float(sx), float(sy), float(sz))
        raise ValueError(f"cubo inválido: {value!r}")


@dataclass(slots=True)
class Camera:
    """Câmera orbital ortográfica.

    offset/shake são frações normalizadas pelo quadro. shake usa a altura
    para os dois eixos, então o tremor tem a mesma intensidade relativa em
    preview e final.
    """

    target: Vec3 = (0.0, 3.0, 0.0)
    yaw: float = 32.0
    pitch: float = 22.0
    zoom: float = 1.0
    offset: tuple[float, float] = (0.0, 0.0)
    shake: tuple[float, float] = (0.0, 0.0)
    roll: float = 0.0


@dataclass(slots=True)
class Shadow:
    x: float
    z: float
    radius: float = 1.0
    alpha: int = 88
    y: float = 1.02


@dataclass(slots=True)
class Glow:
    x: float
    y: float
    z: float
    color: str | Color = "#F4C542"
    radius: float = 0.7
    alpha: float = 0.8
    spikes: int = 0


@dataclass(slots=True)
class SceneState:
    cubes: list[Cube] = field(default_factory=list)
    camera: Camera = field(default_factory=Camera)
    sky: str = "royal"
    shadows: list[Shadow] = field(default_factory=list)
    glows: list[Glow] = field(default_factory=list)


# ---------------------------------------------------------------------------
# Constantes de geometria


# ordem: nome, normal, cantos (0/1), fator de luz
_FACES: tuple[tuple[str, tuple[float, float, float], tuple[tuple[int, int, int], ...], float], ...] = (
    ("top", (0, 1, 0), ((0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)), 1.12),
    ("south", (0, 0, 1), ((0, 0, 1), (0, 1, 1), (1, 1, 1), (1, 0, 1)), 0.93),
    ("east", (1, 0, 0), ((1, 0, 0), (1, 1, 0), (1, 1, 1), (1, 0, 1)), 0.76),
    ("west", (-1, 0, 0), ((0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 0, 1)), 0.62),
    ("north", (0, 0, -1), ((0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0)), 0.49),
    ("bottom", (0, -1, 0), ((0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)), 0.34),
)

_EMISSIVE = {"led_green", "led_red"}
_KNOWN_TEXTURES = set(TEXTURE_BUILDERS)

_SKY_PALETTES = {
    "royal": {
        "top": (5, 6, 17),
        "bottom": (25, 18, 48),
        "aura": (100, 62, 190),
        "aura_strength": 0.38,
        "aura_y": 0.48,
        "dust": (255, 218, 140),
        "stars": 0.00022,
    },
    "alarm": {
        "top": (10, 3, 8),
        "bottom": (44, 11, 18),
        "aura": (196, 42, 37),
        "aura_strength": 0.35,
        "aura_y": 0.55,
        "dust": (255, 118, 88),
        "stars": 0.00014,
    },
    "turbo": {
        "top": (3, 12, 16),
        "bottom": (8, 37, 42),
        "aura": (44, 218, 178),
        "aura_strength": 0.30,
        "aura_y": 0.54,
        "dust": (114, 255, 219),
        "stars": 0.00018,
    },
    "reign": {
        "top": (7, 8, 20),
        "bottom": (48, 27, 18),
        "aura": (225, 157, 52),
        "aura_strength": 0.42,
        "aura_y": 0.36,
        "dust": (255, 215, 130),
        "stars": 0.00020,
    },
    "inflation": {
        "top": (14, 3, 7),
        "bottom": (66, 16, 13),
        "aura": (255, 82, 38),
        "aura_strength": 0.46,
        "aura_y": 0.47,
        "dust": (255, 186, 86),
        "stars": 0.00015,
    },
    "brand": {
        "top": (2, 2, 7),
        "bottom": (9, 4, 15),
        "aura": (235, 32, 158),
        "aura_strength": 0.17,
        "aura_y": 0.48,
        "dust": (255, 230, 142),
        "stars": 0.00008,
    },
}

def _rgb(value: str | Color) -> Color:
    if isinstance(value, tuple):
        return value
    value = value.lstrip("#")
    return tuple(int(value[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]


def _normalize(v: np.ndarray) -> np.ndarray:
    length = float(np.linalg.norm(v))
    if length < 1e-9:
        return v
    return v / length


# ---------------------------------------------------------------------------


class VoxelEngine:
    def __init__(
        self,
        width: int,
        height: int,
        texture_dir: str | Path = DEFAULT_TEXTURE_DIR,
        *,
        super_sample: int = 1,
    ) -> None:
        self.width = int(width)
        self.height = int(height)
        self.super_sample = max(1, int(super_sample))
        self.render_width = self.width * self.super_sample
        self.render_height = self.height * self.super_sample
        self.texture_dir = Path(texture_dir)
        if not all((self.texture_dir / f"{name}.png").exists() for name in _KNOWN_TEXTURES):
            ensure_textures(self.texture_dir)

        self.textures: dict[str, np.ndarray] = {}
        self.texture_index: dict[str, int] = {}
        self._palettes: dict[str, np.ndarray] = {}
        for idx, path in enumerate(sorted(self.texture_dir.glob("*.png"))):
            if path.stem not in _KNOWN_TEXTURES:
                continue
            arr = np.asarray(Image.open(path).convert("RGB"), dtype=np.float32)
            self.textures[path.stem] = arr
            self.texture_index[path.stem] = idx
            self._palettes[path.stem] = self._build_palette(arr)

        self._backgrounds: dict[str, Image.Image] = {}
        self._vignettes: dict[tuple[int, int], Image.Image] = {}
        self._glow_sprites: dict[tuple[int, int, int, int, int], Image.Image] = {}
        self._shadow_sprite: dict[tuple[int, int], Image.Image] = {}

    # -- paletas de textura -------------------------------------------------

    @staticmethod
    def _build_palette(arr: np.ndarray) -> np.ndarray:
        """Mistura a média da textura com amostras dela mesma.

        Retorna 64 cores por face. O índice escolhido por cubo é estável, o
        que preserva a variação de papel/pedra sem custo de texture mapping.
        """
        h, w = arr.shape[:2]
        mean = arr.reshape(-1, 3).mean(axis=0)
        flat = arr.reshape(-1, 3)
        rng = np.random.default_rng(73013)
        out = np.empty((6, 64, 3), dtype=np.float32)
        for f in range(6):
            sample_idx = rng.integers(0, len(flat), size=64)
            samples = flat[sample_idx]
            tone = rng.uniform(0.90, 1.08, size=(64, 1))
            mixed = mean[None, :] * 0.72 + samples * 0.28
            out[f] = np.clip(mixed * tone, 0, 255)
        return out

    def _cube_face_color(self, texture: str, face_idx: int, seed: int) -> tuple[int, int, int]:
        pal = self._palettes.get(texture)
        if pal is None:
            return (220, 30, 220)
        return tuple(int(v) for v in pal[face_idx, seed % 64])

    # -- câmera -------------------------------------------------------------

    def _camera_basis(
        self, camera: Camera
    ) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        yaw = math.radians(camera.yaw)
        pitch = math.radians(camera.pitch)
        to_cam = np.array(
            [math.cos(pitch) * math.sin(yaw), math.sin(pitch), math.cos(pitch) * math.cos(yaw)],
            dtype=np.float64,
        )
        forward = -to_cam
        right = _normalize(np.cross(forward, np.array([0.0, 1.0, 0.0])))
        up = _normalize(np.cross(right, forward))
        if abs(camera.roll) > 1e-5:
            roll = math.radians(camera.roll)
            c, s = math.cos(roll), math.sin(roll)
            right, up = right * c + up * s, -right * s + up * c
        scale = (self.render_height * 0.058) * camera.zoom
        return to_cam, forward, right, up, np.array([scale], dtype=np.float64)

    def _screen_center(self, camera: Camera) -> tuple[float, float]:
        cx = self.render_width * 0.5 + camera.offset[0] * self.render_width
        cy = self.render_height * 0.5 + camera.offset[1] * self.render_height
        cx += camera.shake[0] * self.render_height
        cy += camera.shake[1] * self.render_height
        return cx, cy

    def _project_points(
        self,
        points: np.ndarray,
        camera: Camera,
        basis: tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray, np.ndarray],
    ) -> np.ndarray:
        _, _, right, up, scale_arr = basis
        target = np.asarray(camera.target, dtype=np.float64)
        rel = points - target
        x = rel @ right
        y = rel @ up
        cx, cy = self._screen_center(camera)
        scale = float(scale_arr[0])
        out = np.empty((*points.shape[:-1], 2), dtype=np.float64)
        out[..., 0] = cx + scale * x
        out[..., 1] = cy - scale * y
        return out

    def project_world(
        self, point: Vec3, camera: Camera, basis=None
    ) -> tuple[float, float]:
        basis = basis or self._camera_basis(camera)
        return tuple(self._project_points(np.asarray([point], dtype=np.float64), camera, basis)[0])  # type: ignore[return-value]

    # -- render -------------------------------------------------------------

    def render(self, state: SceneState) -> Image.Image:
        cubes = [Cube.from_any(c) for c in state.cubes]
        camera = state.camera
        basis = self._camera_basis(camera)
        to_cam, forward, right, up, _ = basis

        background = self._background(state.sky)
        image = background.copy().convert("RGBA")

        if cubes:
            # O piso é desenhado primeiro para que as sombras de contato
            # possam ser compostas *sobre* ele e *sob* os objetos.
            ground = [c for c in cubes if c.texture == "stone_floor"]
            rest = [c for c in cubes if c.texture != "stone_floor"]
            if ground:
                self._draw_cubes(image, ground, camera, basis, to_cam, forward, right, up)
            if state.shadows:
                image = Image.alpha_composite(image, self._shadow_layer(state.shadows, camera, basis))
            if rest:
                self._draw_cubes(image, rest, camera, basis, to_cam, forward, right, up)
        elif state.shadows:
            image = Image.alpha_composite(image, self._shadow_layer(state.shadows, camera, basis))

        if state.glows:
            image = Image.alpha_composite(image, self._glow_layer(state.glows, camera, basis))

        image = Image.alpha_composite(image, self._vignette())

        if self.super_sample > 1:
            image = image.convert("RGB").resize(
                (self.width, self.height), Image.Resampling.NEAREST
            )
            return image
        return image.convert("RGB")

    def _draw_cubes(
        self,
        target: Image.Image,
        cubes: list[Cube],
        camera: Camera,
        basis,
        to_cam: np.ndarray,
        forward: np.ndarray,
        right: np.ndarray,
        up: np.ndarray,
    ) -> None:
        n = len(cubes)
        if n == 0:
            return

        pos = np.array([[c.x, c.y, c.z] for c in cubes], dtype=np.float64)
        sizes = np.array([[c.sx, c.sy, c.sz] for c in cubes], dtype=np.float64)
        centers = pos + sizes * 0.5
        target_pos = np.asarray(camera.target, dtype=np.float64)
        depths = (centers - target_pos) @ forward
        order = np.argsort(-depths, kind="stable")

        visible_faces = []
        for face_idx, (name, normal, _, shade) in enumerate(_FACES):
            if float(np.dot(normal, to_cam)) > 0.015:
                visible_faces.append((face_idx, name, shade))

        # Todos os 8 cantos de todos os cubos de uma vez.
        unit = np.array(
            [
                [0, 0, 0],
                [1, 0, 0],
                [0, 1, 0],
                [1, 1, 0],
                [0, 0, 1],
                [1, 0, 1],
                [0, 1, 1],
                [1, 1, 1],
            ],
            dtype=np.float64,
        )
        rel = pos - target_pos
        cx, cy = self._screen_center(camera)
        scale = self.render_height * 0.058 * camera.zoom
        all_screen = np.empty((n, 8, 2), dtype=np.float64)
        for vert in range(8):
            local = unit[vert][None, :] * sizes
            world_rel = rel + local
            all_screen[:, vert, 0] = cx + scale * (world_rel @ right)
            all_screen[:, vert, 1] = cy - scale * (world_rel @ up)

        # Índice por canto, para montar as faces.
        face_corner_idx: dict[str, tuple[int, int, int, int]] = {
            "top": (2, 6, 7, 3),
            "south": (4, 6, 7, 5),
            "east": (1, 3, 7, 5),
            "west": (0, 2, 6, 4),
            "north": (0, 1, 3, 2),
            "bottom": (0, 1, 5, 4),
        }

        draw = ImageDraw.Draw(target)
        for oi in order:
            i = int(oi)
            cube = cubes[i]
            pts_all = all_screen[i]
            min_x = float(pts_all[:, 0].min())
            max_x = float(pts_all[:, 0].max())
            min_y = float(pts_all[:, 1].min())
            max_y = float(pts_all[:, 1].max())
            if max_x < -2 or min_x > self.render_width + 2:
                continue
            if max_y < -2 or min_y > self.render_height + 2:
                continue
            seed = self._cube_seed(cube)
            emissive = cube.texture in _EMISSIVE
            for face_idx, face_name, shade in visible_faces:
                corners = face_corner_idx[face_name]
                pts = pts_all[list(corners)]
                base = self._cube_face_color(cube.texture, face_idx, seed)
                factor = 1.0 if emissive else shade
                color = (
                    min(255, max(0, int(base[0] * factor))),
                    min(255, max(0, int(base[1] * factor))),
                    min(255, max(0, int(base[2] * factor))),
                )
                screen_pts = [
                    (int(round(pts[0, 0])), int(round(pts[0, 1]))),
                    (int(round(pts[1, 0])), int(round(pts[1, 1]))),
                    (int(round(pts[2, 0])), int(round(pts[2, 1]))),
                    (int(round(pts[3, 0])), int(round(pts[3, 1]))),
                ]
                # Evita desenhar faces degeneradas.
                if max(p[0] for p in screen_pts) == min(p[0] for p in screen_pts):
                    continue
                if max(p[1] for p in screen_pts) == min(p[1] for p in screen_pts):
                    continue
                outline = None
                if (max_x - min_x) > 2.5 and (max_y - min_y) > 2.5:
                    outline = (
                        int(color[0] * 0.82),
                        int(color[1] * 0.82),
                        int(color[2] * 0.82),
                    )
                draw.polygon(screen_pts, fill=color, outline=outline)

    @staticmethod
    def _cube_seed(cube: Cube) -> int:
        ix = int(round(cube.x * 20))
        iy = int(round(cube.y * 20))
        iz = int(round(cube.z * 20))
        isx = int(round(cube.sx * 13))
        isy = int(round(cube.sy * 13))
        isz = int(round(cube.sz * 13))
        h = (
            ix * 73856093
            ^ iy * 19349663
            ^ iz * 83492791
            ^ isx * 2654435761
            ^ isy * 40503
            ^ isz * 69069
        )
        return abs(h)

    # -- fundo, sombra e luzes ---------------------------------------------

    def _background(self, sky: str) -> Image.Image:
        if sky in self._backgrounds:
            return self._backgrounds[sky]
        palette = _SKY_PALETTES.get(sky, _SKY_PALETTES["royal"])
        w = max(1, self.width // 2)
        h = max(1, self.height // 2)
        # Gradiente vertical + aura radial + poeira de pixels.
        top = np.array(palette["top"], dtype=np.float32)
        bottom = np.array(palette["bottom"], dtype=np.float32)
        yy = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None, None]
        # ease para a cor de baixo, com mais peso no horizonte
        t = yy ** 1.18
        arr = top[None, None, :] * (1.0 - t) + bottom[None, None, :] * t
        arr = np.repeat(arr, w, axis=1)

        xx = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :, None]
        yy2 = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None, None]
        aura = np.array(palette["aura"], dtype=np.float32)
        dx = (xx - 0.5) * 1.05
        dy = yy2 - palette["aura_y"]
        dist2 = dx * dx + dy * dy * 1.3
        halo = np.exp(-dist2 / 0.065) * palette["aura_strength"]
        arr = arr + aura[None, None, :] * halo

        # Estrelas/poeira fixa, em blocos de 1-2px no fundo (viram 2-4px
        # depois do upscale NEAREST).
        rng = np.random.default_rng(91073 + sum(map(ord, sky)))
        count = max(20, int(w * h * palette["stars"]))
        dust = np.array(palette["dust"], dtype=np.float32)
        xs = rng.integers(0, w, count)
        ys = rng.integers(0, h, count)
        brights = rng.uniform(0.25, 0.95, count)
        for x, y, br in zip(xs, ys, brights):
            arr[y, x] = np.clip(arr[y, x] + dust * br * 0.75, 0, 255)
            if br > 0.72 and y + 1 < h:
                arr[y + 1, x] = np.clip(arr[y + 1, x] + dust * br * 0.35, 0, 255)

        # Dithering ordenado sutil para evitar banding.
        dither = (rng.integers(-2, 3, size=(h, w, 1))).astype(np.float32)
        arr = np.clip(arr + dither, 0, 255).astype(np.uint8)
        bg = Image.fromarray(arr, mode="RGB").resize(
            (self.width, self.height), Image.Resampling.NEAREST
        )
        self._backgrounds[sky] = bg
        return bg

    def _vignette(self) -> Image.Image:
        key = (self.width, self.height)
        if key in self._vignettes:
            return self._vignettes[key]
        w, h = self.width // 2, self.height // 2
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        nx = (xx / max(1, w - 1)) * 2.0 - 1.0
        ny = (yy / max(1, h - 1)) * 2.0 - 1.0
        r = np.sqrt((nx * 0.82) ** 2 + (ny * 0.62) ** 2)
        alpha = np.clip((r - 0.58) * 165.0, 0, 128).astype(np.uint8)
        rgba = np.zeros((h, w, 4), dtype=np.uint8)
        rgba[..., 3] = alpha
        img = Image.fromarray(rgba, mode="RGBA").resize(
            (self.width, self.height), Image.Resampling.NEAREST
        )
        self._vignettes[key] = img
        return img

    def _shadow_layer(self, shadows: Iterable[Shadow], camera: Camera, basis) -> Image.Image:
        layer = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(layer, mode="RGBA")
        for shadow in shadows:
            angles = np.linspace(0, math.tau, 17)[:-1]
            ring = np.stack(
                [
                    shadow.x + np.cos(angles) * shadow.radius,
                    np.full_like(angles, shadow.y),
                    shadow.z + np.sin(angles) * shadow.radius * 0.72,
                ],
                axis=1,
            )
            pts = self._project_points(ring, camera, basis)
            for shrink, alpha in ((1.0, shadow.alpha * 0.28), (0.74, shadow.alpha * 0.5), (0.45, shadow.alpha)):
                center = pts.mean(axis=0)
                scaled = (pts - center) * shrink + center
                poly = [(int(round(x)), int(round(y))) for x, y in scaled]
                draw.polygon(poly, fill=(0, 0, 0, int(alpha)))
        return layer

    def _glow_sprite(self, radius: int, color: Color, alpha: float) -> Image.Image:
        radius = max(3, int(radius))
        alpha_q = max(1, min(255, int(round(alpha * 255 / 8) * 8)))
        key = (radius, color[0], color[1], color[2], alpha_q)
        if key in self._glow_sprites:
            return self._glow_sprites[key]
        size = radius * 2 + 1
        yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
        d = np.sqrt((xx - radius) ** 2 + (yy - radius) ** 2) / max(1, radius)
        falloff = np.exp(-(d * 2.35) ** 2)
        a = np.clip(falloff * alpha_q, 0, 255).astype(np.uint8)
        rgba = np.zeros((size, size, 4), dtype=np.uint8)
        rgba[..., 0] = color[0]
        rgba[..., 1] = color[1]
        rgba[..., 2] = color[2]
        rgba[..., 3] = a
        img = Image.fromarray(rgba, mode="RGBA")
        self._glow_sprites[key] = img
        return img

    def _glow_layer(self, glows: Iterable[Glow], camera: Camera, basis) -> Image.Image:
        layer = Image.new("RGBA", (self.width, self.height), (0, 0, 0, 0))
        draw = ImageDraw.Draw(layer, mode="RGBA")
        scale = self.render_height * 0.058 * camera.zoom
        for glow in glows:
            sx, sy = self.project_world((glow.x, glow.y, glow.z), camera, basis)
            radius_px = max(3, int(round(glow.radius * scale / 4.0) * 4))
            color = _rgb(glow.color)
            sprite = self._glow_sprite(radius_px, color, glow.alpha)
            layer.alpha_composite(sprite, (int(round(sx - radius_px)), int(round(sy - radius_px))))
            if glow.spikes:
                length = radius_px * (0.60 + 0.08 * glow.spikes)
                width = max(1, radius_px // 36)
                for ang in (0, math.pi / 2, math.pi, math.pi * 1.5):
                    dx, dy = math.cos(ang) * length, math.sin(ang) * length
                    draw.line(
                        [(sx - dx, sy - dy), (sx + dx, sy + dy)],
                        fill=(*color, int(105 * min(1.0, glow.alpha + 0.15))),
                        width=width,
                    )
                draw.ellipse(
                    [sx - radius_px * 0.10, sy - radius_px * 0.10, sx + radius_px * 0.10, sy + radius_px * 0.10],
                    fill=(255, 251, 229, 225),
                )
        return layer
