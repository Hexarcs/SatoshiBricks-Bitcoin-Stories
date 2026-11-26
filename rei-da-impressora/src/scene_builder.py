"""Constrói o estado animado de cada cena a partir do storyboard.

Cada função recebe o tempo local `t` e devolve um `SceneState` com os cubos,
câmera, luzes e sombras daquele instante. Nada aqui depende de estado global:
qualquer frame pode ser renderizado isoladamente, em qualquer processo.
"""

from __future__ import annotations

import math
import random

from .voxel_engine import Camera, Cube, Glow, SceneState, Shadow

TAU = math.tau


def _clamp01(x: float) -> float:
    return 0.0 if x <= 0.0 else 1.0 if x >= 1.0 else x


def _smoothstep(edge0: float, edge1: float, x: float) -> float:
    if edge1 == edge0:
        return 1.0 if x >= edge1 else 0.0
    t = _clamp01((x - edge0) / (edge1 - edge0))
    return t * t * (3.0 - 2.0 * t)


def _pulse(t: float, center: float, width: float) -> float:
    if width <= 0:
        return 1.0 if t == center else 0.0
    return math.exp(-((t - center) / width) ** 2)


def _add(
    cubes: list[Cube],
    x: float,
    y: float,
    z: float,
    texture: str,
    sx: float = 1.0,
    sy: float = 1.0,
    sz: float = 1.0,
) -> None:
    cubes.append(Cube(x, y, z, texture, sx, sy, sz))


def _floor(
    cubes: list[Cube],
    x0: int,
    x1: int,
    z0: int,
    z1: int,
    y: int,
    texture: str,
    *,
    cut_corners: int = 0,
) -> None:
    cx, cz = (x0 + x1 + 1) / 2.0, (z0 + z1 + 1) / 2.0
    for x in range(x0, x1 + 1):
        for z in range(z0, z1 + 1):
            if cut_corners:
                if abs((x + 0.5) - cx) + abs((z + 0.5) - cz) > cut_corners:
                    continue
            _add(cubes, x, y, z, texture)


def _add_king(
    cubes: list[Cube],
    cx: float,
    base_y: float,
    cz: float,
    scale: float = 1.0,
    *,
    crown_tex: str = "crown_gold",
) -> tuple[float, float, float]:
    """Adiciona o rei voxel e devolve o centro da coroa (para o glow)."""
    s = scale
    d = 0.55 * s
    w = 0.84 * s
    zmin = cz - d / 2
    zb = zmin - 0.10 * s  # capa atrás do corpo

    # Capa.
    _add(cubes, cx - 0.54 * s, base_y + 0.10 * s, zb, "royal_red", 1.08 * s, 1.58 * s, 0.10 * s)
    # Barra/hem dourado e túnica.
    _add(cubes, cx - 0.47 * s, base_y, zmin - 0.03 * s, crown_tex, 0.94 * s, 0.12 * s, 0.61 * s)
    _add(cubes, cx - 0.42 * s, base_y + 0.12 * s, zmin, "character_body", w, 0.83 * s, d)
    # Cinto e torso.
    _add(cubes, cx - 0.46 * s, base_y + 0.95 * s, zmin - 0.02 * s, crown_tex, 0.92 * s, 0.14 * s, 0.59 * s)
    _add(cubes, cx - 0.36 * s, base_y + 1.09 * s, zmin + 0.03 * s, "character_body", 0.72 * s, 0.62 * s, 0.49 * s)
    # Ombros e braços.
    _add(cubes, cx - 0.54 * s, base_y + 1.60 * s, zmin + 0.01 * s, crown_tex, 0.18 * s, 0.15 * s, 0.53 * s)
    _add(cubes, cx + 0.36 * s, base_y + 1.60 * s, zmin + 0.01 * s, crown_tex, 0.18 * s, 0.15 * s, 0.53 * s)
    _add(cubes, cx - 0.52 * s, base_y + 1.06 * s, zmin + 0.10 * s, "character_body", 0.14 * s, 0.58 * s, 0.36 * s)
    _add(cubes, cx + 0.38 * s, base_y + 1.06 * s, zmin + 0.10 * s, "character_body", 0.14 * s, 0.58 * s, 0.36 * s)
    _add(cubes, cx - 0.52 * s, base_y + 0.95 * s, zmin + 0.10 * s, "character_head", 0.14 * s, 0.14 * s, 0.30 * s)
    _add(cubes, cx + 0.38 * s, base_y + 0.95 * s, zmin + 0.10 * s, "character_head", 0.14 * s, 0.14 * s, 0.30 * s)
    # Pescoço e cabeça.
    _add(cubes, cx - 0.16 * s, base_y + 1.72 * s, cz - 0.16 * s, "character_head", 0.32 * s, 0.12 * s, 0.32 * s)
    head_y = base_y + 1.84 * s
    _add(cubes, cx - 0.31 * s, head_y, cz - 0.29 * s, "character_head", 0.62 * s, 0.62 * s, 0.58 * s)
    # Olhos e boca, em blocos minúsculos na face +Z.
    face_z = cz + 0.29 * s + 0.004
    _add(cubes, cx - 0.19 * s, base_y + 2.10 * s, face_z, "printer_body", 0.07 * s, 0.08 * s, 0.012 * s)
    _add(cubes, cx + 0.12 * s, base_y + 2.10 * s, face_z, "printer_body", 0.07 * s, 0.08 * s, 0.012 * s)
    _add(cubes, cx - 0.06 * s, base_y + 1.96 * s, face_z, "printer_body", 0.12 * s, 0.028 * s, 0.012 * s)
    # Coroa: banda + cinco pontas.
    crown_y = base_y + 2.46 * s
    _add(cubes, cx - 0.41 * s, crown_y, cz - 0.33 * s, crown_tex, 0.82 * s, 0.15 * s, 0.66 * s)
    for dx, dz in ((-0.31, 0.23), (0.0, 0.28), (0.31, 0.23), (-0.30, -0.22), (0.30, -0.22)):
        _add(
            cubes,
            cx + dx * s - 0.07 * s,
            crown_y + 0.15 * s,
            cz + dz * s - 0.07 * s,
            crown_tex,
            0.14 * s,
            0.24 * s,
            0.14 * s,
        )
    # Gema da coroa.
    _add(
        cubes,
        cx - 0.055 * s,
        crown_y + 0.05 * s,
        cz + 0.34 * s,
        "royal_red",
        0.11 * s,
        0.09 * s,
        0.015 * s,
    )
    return (cx, crown_y + 0.22 * s, cz + 0.10 * s)


def _add_particles(
    cubes: list[Cube],
    t: float,
    seed: int,
    cx: float,
    cz: float,
    *,
    count: int,
    y_min: float,
    y_max: float,
    radius_min: float = 2.3,
    radius_max: float = 5.2,
    speed_scale: float = 1.0,
    gold_bias: float = 0.5,
) -> None:
    rng = random.Random(seed)
    span = max(0.5, y_max - y_min)
    for i in range(count):
        ang = rng.uniform(0, TAU)
        rad = rng.uniform(radius_min, radius_max)
        base_y = rng.uniform(y_min, y_max)
        speed = rng.uniform(0.22, 0.9) * speed_scale
        size = rng.uniform(0.07, 0.19)
        weight = rng.random()
        if weight < gold_bias:
            tex = "crown_gold"
        elif weight < gold_bias + 0.55 * (1.0 - gold_bias):
            tex = "leaf_green"
        else:
            tex = "paper_block"
        y = y_min + ((base_y - y_min + t * speed) % span)
        wobble = math.sin(t * 0.65 + i * 1.7) * 0.35
        x = cx + math.cos(ang + t * 0.28 + i * 0.13) * (rad + wobble)
        z = cz + math.sin(ang + t * 0.24 + i * 0.17) * (rad * 0.62)
        sy = size * (0.45 if tex == "leaf_green" else 0.85)
        _add(cubes, x, y, z, tex, size, sy, size * 0.8)


def _animate_king(
    cubes: list[Cube],
    start_index: int,
    base_y: float,
    scale: float,
    t: float,
    *,
    strength: float = 1.0,
) -> tuple[float, float]:
    """Dá vida ao rei: respiração na cabeça e flutuação sutil da coroa.

    Devolve o deslocamento final da coroa para o glow acompanhar o brilho.
    """
    head_cut = base_y + 1.80 * scale
    crown_cut = base_y + 2.36 * scale
    head_dx = 0.012 * scale * strength * math.sin(t * 1.05 + 0.4)
    head_dy = 0.004 * scale * strength * (math.sin(t * 1.7) + 1.0)
    crown_dx = head_dx + 0.014 * scale * strength * math.sin(t * 1.35 + 1.1)
    crown_dy = head_dy + 0.012 * scale * strength * math.sin(t * 2.15 + 1.8)
    for i in range(start_index, len(cubes)):
        c = cubes[i]
        if c.y >= crown_cut:
            cubes[i] = Cube(c.x + crown_dx, c.y + crown_dy, c.z, c.texture, c.sx, c.sy, c.sz)
        elif c.y >= head_cut:
            cubes[i] = Cube(c.x + head_dx, c.y + head_dy, c.z, c.texture, c.sx, c.sy, c.sz)
    return crown_dx, crown_dy


def _add_shadow_rect(shadows: list[Shadow], x: float, z: float, radius: float, alpha: int) -> None:
    shadows.append(Shadow(x, z, radius, alpha))


class SceneBuilder:
    def __init__(self, storyboard: dict) -> None:
        self.storyboard = storyboard
        self.scene_by_id = {s["id"]: s for s in storyboard["scenes"]}
        self._scene2_papers = self._build_scene2_papers()
        self._turbo_schedule = self._build_turbo_schedule()

    # -- API ----------------------------------------------------------------

    def build(self, scene: dict, frame_index: int, fps: int) -> SceneState:
        t = frame_index / float(fps)
        scene_id = scene["id"]
        if scene_id == "trono":
            state = self._build_trono(t, scene)
        elif scene_id == "atolamento":
            state = self._build_atolamento(t, scene)
        elif scene_id == "modo_turbo":
            state = self._build_modo_turbo(t, scene)
        elif scene_id == "reinado":
            state = self._build_reinado(t, scene)
        elif scene_id == "inflacao":
            state = self._build_inflacao(t, scene)
        elif scene_id == "hexarcs_outro":
            state = self._build_hexarcs_outro(t, scene)
        else:
            raise KeyError(f"cena sem builder: {scene_id}")
        state.sky = scene.get("palette", "royal")
        return state

    # -- cena 1: trono ------------------------------------------------------

    def _build_trono(self, t: float, scene: dict) -> SceneState:
        cubes: list[Cube] = []
        shadows: list[Shadow] = []
        glows: list[Glow] = []

        # Ilha de pedra e dais de impressora/quartzo.
        _floor(cubes, -5, 5, -5, 5, 0, "stone_floor", cut_corners=8)
        _floor(cubes, -3, 3, -3, 3, 1, "printer_body")
        _floor(cubes, -2, 2, -2, 2, 2, "paper_block")
        # Cantos dourados no dais.
        for x, z in ((-2, -2), (2, -2), (-2, 2), (2, 2)):
            _add(cubes, x, 2, z, "crown_gold")
        # Escadinha frontal.
        _floor(cubes, -2, 2, 3, 3, 1, "printer_top")
        _floor(cubes, -1, 1, 4, 4, 0, "stone_floor")

        # Trono: encosto estratificado de aço/quartzo e ouro.
        for y, tex in ((3, "printer_body"), (4, "paper_block"), (5, "printer_body")):
            for x in (-1, 0, 1):
                _add(cubes, x, y, -1, tex)
        for x in (-2, 2):
            for y in (3, 4, 5):
                _add(cubes, x, y, -1, "printer_body")
            _add(cubes, x, 6, -1, "crown_gold")
        _add(cubes, 0, 6, -1, "crown_gold")
        _add(cubes, -1, 6, -1, "crown_gold")
        _add(cubes, 1, 6, -1, "crown_gold")
        # Braços do trono.
        for x in (-2, 2):
            _add(cubes, x, 3, 0, "printer_body")
            _add(cubes, x, 4, 0, "crown_gold", 1.0, 0.16, 1.0)
        # Detalhe de "impressora" no encosto.
        _add(cubes, 0, 4.25, -0.02, "screen_cyan", 0.56, 0.30, 0.03)
        _add(cubes, 1, 5.0, -0.02, "led_green", 0.16, 0.16, 0.03)
        # Tapete.
        _add(cubes, -0.62, 3.02, -0.35, "royal_red", 1.24, 0.025, 3.6)
        _add(cubes, -0.78, 3.035, -0.42, "crown_gold", 1.56, 0.012, 0.10)

        king_start = len(cubes)
        crown = _add_king(cubes, 0.5, 3.03, 0.42, 1.0)
        crown_dx, crown_dy = _animate_king(cubes, king_start, 3.03, 1.0, t, strength=1.2)
        # Pequeno brilho ambiente na coroa.
        glint = _pulse(t, 2.45, 0.55)
        glows.append(
            Glow(
                crown[0] + crown_dx,
                crown[1] + crown_dy,
                crown[2],
                "#F4C542",
                0.95 + 0.20 * glint,
                0.46 + 0.36 * glint,
            )
        )
        # Poeira e folhas subindo.
        _add_particles(
            cubes,
            t,
            9101,
            0.5,
            0.5,
            count=68,
            y_min=1.2,
            y_max=9.2,
            radius_min=2.0,
            radius_max=5.4,
            speed_scale=0.85,
            gold_bias=0.42,
        )
        _add_shadow_rect(shadows, 0.5, 0.4, 5.2, 62)
        _add_shadow_rect(shadows, 0.5, 0.4, 3.5, 26)

        yaw = 32.0 + 2.0 * math.sin(t * 0.62 + 0.35)
        zoom = 1.10 + 0.022 * math.sin(t * 0.52)
        camera = Camera(
            target=(0.5, 3.75, 0.05),
            yaw=yaw,
            pitch=21.0 + 0.8 * math.sin(t * 0.4 + 1.2),
            zoom=zoom,
            offset=(0.0, 0.015),
        )
        return SceneState(cubes=cubes, camera=camera, shadows=shadows, glows=glows)

    # -- cena 2: atolamento -------------------------------------------------

    def _build_scene2_papers(self) -> list[dict]:
        rng = random.Random(20260917)
        pile_specs = [
            (-2.95, 0.85, 0.045, 10),
            (3.05, 0.95, 0.045, 10),
            (-3.05, -2.25, 0.045, 8),
            (1.60, 0.20, 2.08, 8),
        ]
        items: list[dict] = []
        for pile_idx, (px, pz, py, cap) in enumerate(pile_specs):
            top = py
            for slot in range(cap):
                sx = rng.uniform(0.62, 1.02)
                sy = rng.uniform(0.15, 0.235)
                sz = rng.uniform(0.50, 0.88)
                items.append(
                    {
                        "pile": pile_idx,
                        "slot": slot,
                        "x": px + rng.uniform(-0.18, 0.18),
                        "z": pz + rng.uniform(-0.18, 0.18),
                        "y": top,
                        "sx": sx,
                        "sy": sy,
                        "sz": sz,
                        "start": 0.0,
                        "fall": rng.uniform(0.42, 0.72),
                        "start_y": rng.uniform(9.2, 11.0),
                        "drift_x": rng.uniform(-0.46, 0.46),
                        "drift_z": rng.uniform(-0.32, 0.32),
                        "sway": rng.uniform(0.6, 1.9),
                        "phase": rng.uniform(0, TAU),
                    }
                )
                top += sy + 0.012
        # Tempos escalonados: papelada durante quase toda a cena.
        rng.shuffle(items)
        for i, item in enumerate(items):
            item["start"] = 0.10 + i * 0.135 + rng.uniform(0.0, 0.08)
        return items

    def _build_atolamento(self, t: float, scene: dict) -> SceneState:
        cubes: list[Cube] = []
        shadows: list[Shadow] = []
        glows: list[Glow] = []
        duration = float(scene["duration"])

        _floor(cubes, -4, 4, -3, 3, 0, "stone_floor")
        floor_cube_count = len(cubes)
        # Pés da impressora.
        for x in (-2.2, 1.8):
            for z in (-1.15, 0.85):
                _add(cubes, x, 0.05, z, "printer_body", 0.36, 0.16, 0.30)
        # Corpo principal + scanner.
        _add(cubes, -2.5, 0.20, -1.30, "printer_body", 5.0, 1.25, 2.60)
        _add(cubes, -2.2, 1.45, -1.10, "printer_top", 4.4, 0.52, 2.20)
        _add(cubes, -1.95, 1.97, -0.95, "printer_body", 3.9, 0.10, 1.75)
        # Bandeja de entrada com resmas.
        _add(cubes, -1.55, 2.07, -0.75, "paper_block", 2.8, 0.20, 1.35)
        for i in range(4):
            _add(cubes, -1.30 + i * 0.07, 2.27 + i * 0.055, -0.58 + i * 0.04, "paper_block", 2.15, 0.065, 1.0)
        # Frente: saída de papel e painel.
        _add(cubes, -1.85, 0.56, 1.30, "printer_body", 3.7, 0.20, 0.06)
        _add(cubes, -1.42, 0.61, 1.33, "paper_block", 2.85, 0.045, 0.56)
        _add(cubes, -1.55, 1.08, 1.31, "printer_top", 2.55, 0.48, 0.06)
        _add(cubes, -1.27, 1.18, 1.35, "screen_cyan", 0.95, 0.26, 0.025)
        # Botões e emblema.
        for i, tex in enumerate(("led_green", "crown_gold", "led_red")):
            _add(cubes, 0.10 + i * 0.26, 1.20, 1.35, tex, 0.13, 0.10, 0.035)
        _add(cubes, -0.20, 0.82, 1.34, "crown_gold", 0.52, 0.17, 0.035)
        # LED com moldura.
        _add(cubes, 1.02, 1.39, 1.33, "printer_body", 0.44, 0.44, 0.055)
        # Laterais/ventilação no lado visível +X.
        _add(cubes, 2.505, 0.45, -0.95, "printer_body", 0.035, 0.70, 1.70)
        for z in (-0.65, -0.25, 0.15, 0.55):
            _add(cubes, 2.545, 0.58, z, "printer_top", 0.012, 0.38, 0.10)
        # Tampa superior/traseira.
        _add(cubes, -2.05, 2.27, -1.22, "printer_top", 4.1, 0.08, 0.35)

        # LED: verde até o primeiro erro, depois vermelho piscando.
        led_center = (1.24, 1.61, 1.38)
        if t < 0.72:
            _add(cubes, 1.08, 1.45, 1.36, "led_green", 0.24, 0.24, 0.045)
            glows.append(Glow(*led_center, "#39F090", 0.44, 0.44))
        else:
            phase = math.sin((t - 0.72) * TAU * 5.4)
            on = phase > -0.18
            if on:
                _add(cubes, 1.08, 1.45, 1.36, "led_red", 0.24, 0.24, 0.045)
                alpha = 0.50 + 0.36 * _clamp01(phase)
                glows.append(Glow(*led_center, "#FF4238", 0.50, alpha))
            else:
                _add(cubes, 1.08, 1.45, 1.36, "led_red", 0.18, 0.18, 0.030)
        # Brilho frio da tela.
        glows.append(Glow(-0.80, 1.31, 1.40, "#4DEFE0", 0.42, 0.20))

        # Papéis caindo e formando pilhas.
        for p in self._scene2_papers:
            start = p["start"]
            land_t = start + p["fall"]
            if t < start:
                continue
            if t < land_t:
                u = (t - start) / p["fall"]
                ue = u * u
                x = p["x"] + p["drift_x"] * (1.0 - u) + math.sin(u * math.pi * 1.2 + p["phase"]) * 0.05
                z = p["z"] + p["drift_z"] * (1.0 - u)
                y = p["start_y"] - (p["start_y"] - p["y"]) * ue
            else:
                age = t - land_t
                x = p["x"]
                z = p["z"]
                bounce = abs(math.sin(age * 22.0 + p["phase"])) * 0.055 * math.exp(-age * 7.0)
                y = p["y"] + bounce
                # Faíscas/folhas de papel no impacto.
                if age < 0.26:
                    for k in range(2):
                        a = p["phase"] + k * 2.1
                        _add(
                            cubes,
                            x + math.cos(a) * (0.35 + age * 1.4),
                            y + 0.08 + age * 0.9,
                            z + math.sin(a) * (0.24 + age * 0.7),
                            "paper_block",
                            0.055,
                            0.035,
                            0.05,
                        )
            _add(cubes, x, y, z, "paper_block", p["sx"], p["sy"], p["sz"])

        # Pequenos cacos de papel no chão.
        rng = random.Random(811)
        for i in range(26):
            x = rng.uniform(-4.0, 4.0)
            z = rng.uniform(-2.8, 2.8)
            if abs(x) < 2.8 and abs(z) < 1.6:
                continue
            _add(cubes, x, 0.02, z, "paper_block", rng.uniform(0.06, 0.16), 0.035, rng.uniform(0.06, 0.15))

        # O piso tem 1 unidade de espessura: assenta impressora e papelada
        # sobre sua face superior.
        cubes[floor_cube_count:] = [
            Cube(c.x, c.y + 1.0, c.z, c.texture, c.sx, c.sy, c.sz)
            for c in cubes[floor_cube_count:]
        ]
        for glow in glows:
            glow.y += 1.0
        _add_shadow_rect(shadows, 0.0, 0.0, 3.8, 76)
        _add_shadow_rect(shadows, -2.95, 0.85, 1.0, 42)
        _add_shadow_rect(shadows, 3.05, 0.95, 1.0, 42)
        _add_shadow_rect(shadows, -3.05, -2.25, 0.9, 36)

        # Câmera: leve aproximação + shake progressivo.
        build = _smoothstep(1.1, 2.5, t)
        peak = _smoothstep(4.1, 5.5, t)
        amp = 0.0032 * build + 0.0043 * peak
        shake_x = amp * (math.sin(t * 63.0 + 0.3) + 0.55 * math.sin(t * 117.0 + 1.4))
        shake_y = amp * (0.74 * math.sin(t * 57.0 + 2.1) + 0.42 * math.cos(t * 91.0))
        camera = Camera(
            target=(-0.08, 3.60, 0.15),
            yaw=28.5 - 2.2 * _smoothstep(0, duration, t),
            pitch=18.5 + 0.5 * math.sin(t * 0.7),
            zoom=1.34 + 0.08 * _smoothstep(0.0, duration, t),
            offset=(0.0, 0.006),
            shake=(shake_x, shake_y),
            roll=0.18 * math.sin(t * 33.0) * min(1.0, amp * 160.0),
        )
        return SceneState(cubes=cubes, camera=camera, shadows=shadows, glows=glows)

    # -- cena 3: modo turbo -------------------------------------------------

    def _build_turbo_schedule(self) -> list[dict]:
        total = 30
        base_y = 0.175
        items = []
        for i in range(total):
            frac = i / max(1, total - 1)
            spawn = 0.28 + 4.75 * (frac ** 0.63)
            slot = i // 3
            stack = i % 3
            z = (1.55, 0.0, -1.55)[stack]
            items.append(
                {
                    "i": i,
                    "spawn": spawn,
                    "land": spawn + 0.34 + 0.04 * ((i % 5) / 4.0),
                    "stack": stack,
                    "slot": slot,
                    "target": (4.35 + (slot % 2) * 0.05, base_y + slot * 0.245, z),
                }
            )
        return items

    def _build_modo_turbo(self, t: float, scene: dict) -> SceneState:
        cubes: list[Cube] = []
        shadows: list[Shadow] = []
        glows: list[Glow] = []
        duration = float(scene["duration"])

        _floor(cubes, -5, 5, -4, 3, 0, "stone_floor")
        floor_cube_count = len(cubes)
        # Base/console industrial.
        _add(cubes, -5.0, 0.0, -1.50, "printer_body", 2.4, 2.15, 3.0)
        _add(cubes, -4.8, 2.15, -1.30, "printer_top", 2.0, 0.78, 2.6)
        _add(cubes, -4.45, 2.93, -0.95, "printer_body", 1.25, 0.58, 1.45)
        # Painel frontal.
        _add(cubes, -4.55, 0.85, 1.51, "screen_cyan", 1.40, 0.58, 0.04)
        _add(cubes, -4.35, 0.52, 1.52, "printer_top", 0.55, 0.09, 0.035)
        _add(cubes, -4.90, 2.05, 1.53, "crown_gold", 0.28, 0.12, 0.035)
        _add(cubes, -4.35, 2.05, 1.53, "led_green", 0.18, 0.12, 0.035)
        # Faixa luminosa no lado visível.
        _add(cubes, -2.56, 0.55, -0.92, "led_green", 0.035, 0.12, 1.55)
        # Farol superior.
        _add(cubes, -3.85, 3.51, 0.0, "printer_body", 0.45, 0.10, 0.45)
        beacon = (-3.62, 3.78, 0.0)
        _add(cubes, -3.76, 3.61, -0.14, "led_green", 0.28, 0.28, 0.28)
        glows.append(Glow(*beacon, "#48F5B4", 0.52, 0.64 + 0.12 * math.sin(t * 7.0)))

        # Engrenagem voxel girando na frente da máquina.
        hub = (-3.80, 2.28, 1.56)
        for i in range(8):
            a = t * (1.4 + 1.2 * (t / duration)) + i * TAU / 8
            r = 0.48
            gx = hub[0] + math.cos(a) * r
            gy = hub[1] + math.sin(a) * r
            _add(cubes, gx - 0.10, gy - 0.10, hub[2] - 0.03, "crown_gold" if i % 2 else "printer_top", 0.20, 0.20, 0.10)
        _add(cubes, hub[0] - 0.15, hub[1] - 0.15, hub[2] + 0.02, "printer_body", 0.30, 0.30, 0.08)
        _add(cubes, hub[0] - 0.06, hub[1] - 0.06, hub[2] + 0.07, "led_green", 0.12, 0.12, 0.05)

        # Esteira.
        _add(cubes, -2.65, 1.68, -1.05, "printer_body", 5.65, 0.38, 2.10)
        _add(cubes, -2.60, 2.06, -0.94, "printer_body", 5.55, 0.05, 1.88)
        _add(cubes, -2.60, 2.10, -1.02, "crown_gold", 5.60, 0.10, 0.10)
        _add(cubes, -2.60, 2.10, 0.92, "crown_gold", 5.60, 0.10, 0.10)
        for x in (-1.6, 1.5):
            for z in (-0.75, 0.65):
                _add(cubes, x, 0.0, z, "printer_body", 0.18, 1.67, 0.18)
        # Rolete/estrutura perto da saída.
        _add(cubes, 2.75, 1.75, -1.02, "printer_top", 0.55, 1.25, 0.20)
        # Chute de saída.
        _add(cubes, 2.95, 2.03, -0.82, "printer_body", 0.90, 0.95, 1.65)
        _add(cubes, 3.28, 2.95, -0.60, "printer_top", 0.57, 0.12, 1.22)
        _add(cubes, 3.41, 2.40, 0.02, "led_green", 0.10, 0.16, 0.35)
        glows.append(Glow(3.47, 2.48, 0.02, "#48F5B4", 0.35, 0.52))
        # Paletes para as pilhas.
        for z in (1.55, 0.0, -1.55):
            _add(cubes, 4.05, 0.03, z - 0.47, "printer_body", 0.95, 0.10, 0.94)
            _add(cubes, 4.10, 0.13, z - 0.42, "crown_gold", 0.85, 0.035, 0.84)

        # Cinta transportadora em movimento, velocidade crescente.
        travel = 1.05 * t + 0.285 * t * t
        gap = 0.92
        for lane_z in (-0.48, 0.42):
            for i in range(6):
                x = -2.52 + ((travel + i * gap) % 5.35)
                if x > 2.82:
                    continue
                _add(cubes, x, 2.12, lane_z - 0.13, "paper_block", 0.26, 0.20, 0.26)
                # Rastro luminoso curto, reforçando a aceleração.
                if i < 3:
                    _add(cubes, x - 0.30, 2.22, lane_z - 0.015, "led_green", 0.22, 0.018, 0.03)
        # Claras/cleats da esteira.
        for i in range(9):
            x = -2.58 + ((travel * 0.82 + i * 0.64) % 5.35)
            if x > 2.80:
                continue
            _add(cubes, x, 2.065, -0.95, "crown_gold", 0.055, 0.035, 1.75)

        # Papéis sendo cuspido e pranchas empilhadas.
        for p in self._turbo_schedule:
            if t < p["spawn"]:
                continue
            tx, ty, tz = p["target"]
            if t >= p["land"]:
                # Pilhas organizadas (com offsets minúsculos).
                _add(
                    cubes,
                    tx,
                    ty,
                    tz - 0.28,
                    "paper_block",
                    0.67,
                    0.22,
                    0.56,
                )
            else:
                u = (t - p["spawn"]) / max(0.01, p["land"] - p["spawn"])
                ease = u * u * (3 - 2 * u)
                x = 3.48 + (tx - 3.48) * ease
                z = 0.03 + (tz - 0.03) * ease
                y = 2.78 + (ty + 0.25 - 2.78) * ease + math.sin(math.pi * u) * 0.62
                _add(cubes, x, y, z - 0.22, "paper_block", 0.46, 0.18, 0.44)

        # Faíscas de papel no ar perto da boca de saída.
        rng = random.Random(5321)
        for i in range(16):
            phase = rng.uniform(0, TAU)
            speed = rng.uniform(0.7, 2.4)
            life = 0.35 + 0.18 * (t % 1.0)
            x = 3.65 + math.cos(phase + t * speed) * 0.22
            y = 2.55 + math.sin(phase * 1.7 + t * speed * 1.3) * 0.30
            z = math.sin(phase + t * speed * 0.7) * 0.50
            _add(cubes, x, y, z, "crown_gold" if i % 3 == 0 else "paper_block", 0.07, 0.06, 0.07)

        # Sobe todo o conjunto industrial para a face superior do piso.
        cubes[floor_cube_count:] = [
            Cube(c.x, c.y + 1.0, c.z, c.texture, c.sx, c.sy, c.sz)
            for c in cubes[floor_cube_count:]
        ]
        for glow in glows:
            glow.y += 1.0
        _add_shadow_rect(shadows, -3.8, 0.0, 2.8, 72)
        _add_shadow_rect(shadows, 0.2, 0.0, 3.6, 45)
        _add_shadow_rect(shadows, 4.45, 0.0, 1.55, 50)
        _add_shadow_rect(shadows, 4.45, 1.55, 0.7, 28)
        _add_shadow_rect(shadows, 4.45, -1.55, 0.7, 28)

        # Câmera animada e rastro de aceleração no fim.
        climb = _smoothstep(0.8, 5.1, t)
        amp = 0.0018 * _smoothstep(3.6, 4.6, t)
        camera = Camera(
            target=(0.0, 3.55, 0.0),
            yaw=28.0 + 2.0 * math.sin(t * 0.72 + 0.2),
            pitch=20.0 + 0.7 * math.sin(t * 0.45),
            zoom=0.98 + 0.05 * climb,
            offset=(0.0, 0.015),
            shake=(
                amp * math.sin(t * 72.0),
                amp * 0.7 * math.cos(t * 64.0),
            ),
            roll=-0.22 * math.sin(t * 0.55) * climb,
        )
        return SceneState(cubes=cubes, camera=camera, shadows=shadows, glows=glows)

    # -- cena 4: reinado ----------------------------------------------------

    def _build_reinado(self, t: float, scene: dict) -> SceneState:
        cubes: list[Cube] = []
        shadows: list[Shadow] = []
        glows: list[Glow] = []
        duration = float(scene["duration"])

        _floor(cubes, -5, 5, -5, 5, 0, "stone_floor", cut_corners=8)
        _floor(cubes, -3, 3, -3, 3, 1, "printer_body")
        # Borda dourada do pedestal (as faces externas ficam em -3/4).
        for x in range(-3, 4):
            _add(cubes, x, 2.0, 4.01, "crown_gold", 1.0, 0.035, 0.10)
            _add(cubes, x, 2.0, -3.03, "crown_gold", 1.0, 0.035, 0.10)
        for z in range(-3, 4):
            _add(cubes, 4.01, 2.0, z, "crown_gold", 0.10, 0.035, 1.0)
            _add(cubes, -3.03, 2.0, z, "crown_gold", 0.10, 0.035, 1.0)

        # Torre de resmas: 14 camadas de 3x3, com cintas douradas.
        tower_x = (-1.0, 0.0, 1.0)
        tower_z = (-1.0, 0.0, 1.0)
        level_h = 0.34
        levels = 14
        tower_base = 2.0
        for level in range(levels):
            y = tower_base + level * level_h
            for ix, x in enumerate(tower_x):
                for iz, z in enumerate(tower_z):
                    # Pequeno rejunte entre resmas.
                    _add(cubes, x + 0.01, y, z + 0.01, "paper_block", 0.96, level_h - 0.012, 0.96)
            # Cintas/cantoneiras de ouro em três alturas.
            if level in (3, 7, 11):
                for x in tower_x:
                    _add(cubes, x - 0.04, y + 0.03, 1.976, "crown_gold", 1.04, 0.07, 0.035)
                    _add(cubes, x - 0.04, y + 0.03, -1.028, "crown_gold", 1.04, 0.07, 0.035)
                for z in tower_z:
                    _add(cubes, 1.976, y + 0.03, z - 0.04, "crown_gold", 0.035, 0.07, 1.04)
                    _add(cubes, -1.028, y + 0.03, z - 0.04, "crown_gold", 0.035, 0.07, 1.04)
        tower_top = tower_base + levels * level_h
        # Plataforma/tampa dourada sob o rei (acompanha a largura real da torre).
        _add(cubes, -1.04, tower_top, -1.04, "crown_gold", 3.08, 0.10, 3.08)
        _add(cubes, -0.95, tower_top + 0.10, -0.95, "paper_block", 2.90, 0.08, 2.90)

        king_base = tower_top + 0.18
        king_start = len(cubes)
        crown = _add_king(cubes, 0.5, king_base, 0.35, 1.18)
        crown_dx, crown_dy = _animate_king(cubes, king_start, king_base, 1.18, t, strength=0.7)

        # Pilhas laterais menores, como um reino organizado.
        side_stacks = ((-4.35, 0.65, 5), (4.55, -0.70, 4), (-4.25, -2.80, 3))
        for side_x, side_z, height in side_stacks:
            for i in range(height):
                _add(cubes, side_x - 0.36, 1.08 + i * 0.22, side_z - 0.30, "paper_block", 0.72, 0.20, 0.60)
            _add(cubes, side_x - 0.44, 1.0, side_z - 0.38, "printer_body", 0.88, 0.08, 0.76)

        # Moedas/blocos de ouro espalhados.
        for x, z in ((-4.65, 1.20), (4.75, 1.15), (4.55, -2.9), (-4.55, -3.25), (2.6, 2.55)):
            _add(cubes, x, 1.015, z, "crown_gold", 0.20, 0.045, 0.20)

        # Partículas douradas lentas.
        _add_particles(
            cubes,
            t,
            4433,
            0.5,
            0.0,
            count=44,
            y_min=1.2,
            y_max=10.3,
            radius_min=2.4,
            radius_max=6.0,
            speed_scale=0.55,
            gold_bias=0.76,
        )

        # Brilho da coroa com flare que abre no meio da cena.
        ramp = _smoothstep(0.65, 1.75, t)
        pulse = _pulse(t, 1.85, 0.62)
        glows.append(
            Glow(
                crown[0] + crown_dx,
                crown[1] + crown_dy,
                crown[2] + 0.05,
                "#F8D36B",
                1.05 + 0.25 * ramp + 0.08 * pulse,
                0.50 + 0.38 * ramp,
            )
        )
        glows.append(Glow(0.5, 8.0, -0.4, "#E89B3A", 1.9, 0.16 + 0.08 * ramp))

        _add_shadow_rect(shadows, 0.5, 0.1, 4.8, 68)
        _add_shadow_rect(shadows, 0.5, 0.1, 2.2, 42)
        for x, z, _ in side_stacks:
            _add_shadow_rect(shadows, x, z, 1.1, 36)

        pull = _smoothstep(0.0, duration, t)
        camera = Camera(
            target=(0.5, 5.55 + 0.25 * pull, 0.0),
            yaw=32.5 - 2.1 * pull + 0.35 * math.sin(t * 0.33),
            pitch=19.0 - 0.8 * pull,
            zoom=1.155 - 0.080 * pull,
            offset=(0.0, -0.018),
            roll=0.10 * math.sin(t * 0.28),
        )
        return SceneState(cubes=cubes, camera=camera, shadows=shadows, glows=glows)


    # -- cena 5: inflação ---------------------------------------------------

    def _build_inflacao(self, t: float, scene: dict) -> SceneState:
        cubes: list[Cube] = []
        shadows: list[Shadow] = []
        glows: list[Glow] = []
        duration = float(scene["duration"])
        collapse = _smoothstep(0.35, 3.25, t)
        chaos = _smoothstep(0.05, 1.15, t)

        # Mesmo reino, agora com o chão tomado por vermelho de alerta.
        _floor(cubes, -5, 5, -5, 5, 0, "stone_floor", cut_corners=8)
        _floor(cubes, -3, 3, -3, 3, 1, "printer_body")
        for x in range(-3, 4):
            if (x + 5) % 3:
                _add(cubes, x, 2.0, 4.01, "crown_gold", 1.0, 0.035, 0.10)
                _add(cubes, x, 2.0, -3.03, "crown_gold", 1.0, 0.035, 0.10)
        for z in range(-3, 4):
            if (z + 4) % 3:
                _add(cubes, 4.01, 2.0, z, "crown_gold", 0.10, 0.035, 1.0)
                _add(cubes, -3.03, 2.0, z, "crown_gold", 0.10, 0.035, 1.0)

        # Torres de resmas entortando e perdendo blocos.
        levels = 10
        level_h = 0.34
        tower_base = 2.0
        tower_x = (-1.0, 0.0, 1.0)
        tower_z = (-1.0, 0.0, 1.0)
        top_dx = 0.0
        top_dz = 0.0
        tower_top = tower_base + levels * level_h
        for level in range(levels):
            frac = level / max(1, levels - 1)
            lean_x = (
                (frac ** 1.35) * 0.92 * collapse
                + math.sin(t * 2.25 + level * 0.78) * 0.060 * frac * collapse
            )
            lean_z = (
                (frac ** 1.45) * 0.28 * collapse * math.sin(t * 1.35 + 0.4)
                + math.cos(t * 1.9 + level * 0.55) * 0.035 * frac * collapse
            )
            top_dx, top_dz = lean_x, lean_z
            y = tower_base + level * level_h
            for ix, x in enumerate(tower_x):
                for iz, z in enumerate(tower_z):
                    key = level * 37 + ix * 13 + iz * 7
                    damage = ((key * 37 + 11) % 101) / 100.0
                    missing_limit = 0.0 if level < 5 else (level - 4) * 0.105 * collapse
                    if level < levels - 1 and damage < missing_limit:
                        continue
                    jitter = math.sin(t * 3.1 + key * 0.9) * 0.024 * frac * collapse
                    _add(
                        cubes,
                        x + 0.01 + lean_x + jitter,
                        y + max(0.0, math.sin(t * 2.65 + key * 0.43)) * 0.035 * frac * collapse,
                        z + 0.01 + lean_z,
                        "paper_block",
                        0.96,
                        level_h - 0.012,
                        0.96,
                    )
            if level in (2, 5, 8):
                for ix, x in enumerate(tower_x):
                    if (level + ix) % 3 == 0:
                        continue
                    _add(cubes, x - 0.03 + lean_x, y + 0.035, 1.975 + lean_z, "crown_gold", 1.04, 0.07, 0.035)
                    _add(cubes, x - 0.03 + lean_x, y + 0.035, -1.027 + lean_z, "crown_gold", 1.04, 0.07, 0.035)
                for iz, z in enumerate(tower_z):
                    if (level + iz) % 3 == 1:
                        continue
                    _add(cubes, 1.975 + lean_x, y + 0.035, z - 0.03 + lean_z, "crown_gold", 0.035, 0.07, 1.04)
                    _add(cubes, -1.027 + lean_x, y + 0.035, z - 0.03 + lean_z, "crown_gold", 0.035, 0.07, 1.04)

        # Tampa dourada + rei em cima da torre inclinada.
        _add(cubes, -1.04 + top_dx, tower_top, -1.04 + top_dz, "crown_gold", 3.08, 0.10, 3.08)
        _add(cubes, -0.95 + top_dx, tower_top + 0.10, -0.95 + top_dz, "paper_block", 2.90, 0.08, 2.90)
        king_base = tower_top + 0.18
        king_start = len(cubes)
        crown = _add_king(cubes, 0.5 + top_dx, king_base, 0.35 + top_dz, 1.18)
        crown_dx, crown_dy = _animate_king(
            cubes, king_start, king_base, 1.18, t, strength=2.5
        )

        # Rede de alerta no pedestal.
        for x, z in ((-3.4, 2.8), (4.4, 2.8), (-3.4, -2.8), (4.4, -2.8)):
            blink = 0.45 + 0.55 * (0.5 + 0.5 * math.sin(t * 12.0 + x + z))
            if blink > 0.35:
                _add(cubes, x - 0.10, 1.12, z - 0.10, "led_red", 0.20, 0.12, 0.20)
            glows.append(Glow(x, 1.25, z, "#FF4238", 0.45, 0.22 + 0.22 * blink))

        # Papel, moedas e brasas girando em volta do colapso.
        rng = random.Random(12011)
        for i in range(28):
            if i / 28 > chaos:
                continue
            angle = rng.uniform(0, TAU)
            radius = rng.uniform(1.8, 4.6)
            base_y = rng.uniform(2.0, 7.8)
            speed = rng.uniform(0.55, 1.65)
            size = rng.uniform(0.10, 0.30)
            rise = i % 2 == 0
            y_span = 6.8
            phase = (base_y + t * speed * (1 if rise else -1.2)) % y_span
            y = 1.15 + phase
            x = 0.5 + math.cos(angle + t * (0.62 + 0.11 * (i % 4))) * radius
            z = 0.35 + math.sin(angle + t * (0.48 + 0.08 * (i % 5))) * (radius * 0.68)
            tex = "crown_gold" if i % 4 == 0 else "paper_block"
            sy = size * (0.28 if tex == "crown_gold" else 0.72)
            _add(cubes, x, y, z, tex, size, sy, size * 0.82)
        for i in range(14):
            if i / 14 > chaos:
                continue
            angle = rng.uniform(0, TAU)
            radius = rng.uniform(2.1, 5.0)
            speed = rng.uniform(0.8, 1.9)
            y = 1.2 + ((rng.uniform(0.0, 6.5) + t * speed) % 6.5)
            _add(
                cubes,
                0.5 + math.cos(angle + t * 0.9) * radius,
                y,
                0.35 + math.sin(angle + t * 0.7) * radius * 0.65,
                "led_red",
                0.07,
                0.10,
                0.07,
            )

        # Resmas no chão, como dinheiro que perdeu a função.
        rng2 = random.Random(777)
        for _ in range(20):
            _add(
                cubes,
                rng2.uniform(-4.6, 5.0),
                1.03,
                rng2.uniform(-4.4, 4.6),
                "paper_block",
                rng2.uniform(0.25, 0.65),
                0.06,
                rng2.uniform(0.22, 0.52),
            )

        # Aura de incêndio atrás da torre + coroa.
        for k, (gx, gy, gz, rad, alpha) in enumerate(
            ((-2.4, 4.0, -2.0, 1.8, 0.20), (3.0, 5.2, -1.8, 1.5, 0.16), (0.5, 6.5, -2.0, 2.0, 0.12))
        ):
            glows.append(Glow(gx, gy, gz, "#FF5A32", rad, alpha * (0.35 + 0.65 * collapse)))
        glows.append(
            Glow(
                crown[0] + crown_dx,
                crown[1] + crown_dy,
                crown[2],
                "#FFC85A",
                0.85 + 0.15 * collapse,
                0.58,
            )
        )

        _add_shadow_rect(shadows, 0.5, 0.1, 5.0, 72)
        _add_shadow_rect(shadows, 0.5, 0.1, 2.2, 38)
        for x in (-4.65, 4.75):
            for z in (1.1, -3.1):
                _add_shadow_rect(shadows, x, z, 0.7, 22)

        # Câmera instável: o reino inteiro está tremendo.
        amp = 0.0018 + 0.0062 * collapse
        amp += 0.0028 * _pulse(t, 3.25, 0.16)
        shake_x = amp * (math.sin(t * 67.0 + 0.4) + 0.48 * math.sin(t * 123.0 + 1.2))
        shake_y = amp * (0.82 * math.sin(t * 59.0 + 2.3) + 0.38 * math.cos(t * 97.0))
        camera = Camera(
            target=(0.5 + top_dx * 0.18, 5.88, 0.0),
            yaw=32.0 - 1.8 * _smoothstep(0.0, duration, t) + 0.55 * math.sin(t * 1.1),
            pitch=18.5 + 1.0 * collapse * math.sin(t * 1.7),
            zoom=1.07 - 0.04 * _smoothstep(0.0, duration, t),
            offset=(0.0, 0.028),
            shake=(shake_x, shake_y),
            roll=0.55 * math.sin(t * 2.9) * collapse,
        )
        return SceneState(cubes=cubes, camera=camera, shadows=shadows, glows=glows)

    # -- cena 6: assinatura Hexarcs ---------------------------------------

    def _build_hexarcs_outro(self, t: float, scene: dict) -> SceneState:
        """End card: o logo é composto pelo overlay do render_pipeline."""
        camera = Camera(target=(0.0, 3.0, 0.0), yaw=0.0, pitch=20.0, zoom=1.0)
        return SceneState(cubes=[], camera=camera, sky="brand")


# Função utilitária para testes rápidos fora do pipeline.
def build_frame(builder: SceneBuilder, scene: dict, frame_index: int, fps: int) -> SceneState:
    return builder.build(scene, frame_index, fps)
