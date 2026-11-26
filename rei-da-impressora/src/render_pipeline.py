"""Pipeline de renderização, overlay de texto, ffmpeg e timeline markers.

Uso:
    python3 -m src.render_pipeline --mode preview
    python3 -m src.render_pipeline --mode final

Os frames são renderizados em paralelo e enviados em ordem ao stdin do
ffmpeg. Nenhum frame fica acumulado no processo principal além da janela
de chunks em voo.
"""

from __future__ import annotations

import argparse
import json
import math
import multiprocessing as mp
import os
import shutil
import subprocess
import sys
import time
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import PIL
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from .gen_textures import DEFAULT_TEXTURE_DIR, ensure_textures, generate_textures
from .scene_builder import SceneBuilder
from .voxel_engine import VoxelEngine

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_STORYBOARD = ROOT / "config" / "storyboard.json"
DEFAULT_OUTPUT_DIR = ROOT / "output"

FONT_CANDIDATES = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSansNarrow-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "C:/Windows/Fonts/arialbd.ttf",
)


# ---------------------------------------------------------------------------
# Texto


def _clamp(x: float, lo: float = 0.0, hi: float = 1.0) -> float:
    return lo if x < lo else hi if x > hi else x


def _ease_out_cubic(x: float) -> float:
    x = _clamp(x)
    return 1.0 - (1.0 - x) ** 3


def _wrap_text(text: str, font: ImageFont.FreeTypeFont | ImageFont.ImageFont, max_width: float) -> list[str]:
    words = text.split()
    if not words:
        return []
    lines: list[str] = []
    current = words[0]
    for word in words[1:]:
        attempt = f"{current} {word}"
        if font.getlength(attempt) <= max_width:
            current = attempt
        else:
            lines.append(current)
            current = word
    lines.append(current)
    return lines


@dataclass(slots=True)
class TextLayout:
    image: Image.Image
    y: int


@dataclass(slots=True)
class LogoLayout:
    image: Image.Image
    x: int
    y: int


class TextOverlay:
    """Overlay tipográfico com contorno, sombra de cor e animação de entrada."""

    def __init__(self, width: int, height: int, storyboard: dict) -> None:
        self.width = width
        self.height = height
        self.storyboard = storyboard
        self.font_path = self._find_font()
        self._font_cache: dict[int, ImageFont.FreeTypeFont | ImageFont.ImageFont] = {}
        self._layout_cache: dict[str, TextLayout | None] = {}
        self._alpha_cache: dict[tuple[str, int], Image.Image] = {}
        self._logo_cache: dict[str, LogoLayout | None] = {}
        self._logo_alpha_cache: dict[tuple[str, int], Image.Image] = {}
        self._top_scrim = self._make_scrim("top", height * 0.34, 66)
        # Reserva a parte inferior para CTA/legenda: escurece sem esconder a
        # silhueta da torre. A proporção vem do storyboard.
        self._bottom_fades: dict[float, Image.Image] = {}

    @staticmethod
    def _find_font() -> str | None:
        for candidate in FONT_CANDIDATES:
            if Path(candidate).exists():
                return candidate
        return None

    def _font(self, size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
        size = max(8, int(size))
        if size in self._font_cache:
            return self._font_cache[size]
        if self.font_path:
            font = ImageFont.truetype(self.font_path, size=size)
        else:
            try:
                font = ImageFont.load_default(size=size)  # Pillow >= 10.1
            except TypeError:
                font = ImageFont.load_default()
        self._font_cache[size] = font
        return font

    def _make_scrim(self, side: str, span: float, max_alpha: int) -> Image.Image:
        h = self.height
        yy = np.arange(h, dtype=np.float32)[:, None]
        if side == "top":
            k = np.clip(1.0 - yy / max(1.0, span), 0.0, 1.0) ** 1.55
        else:
            k = np.clip((yy - (h - span)) / max(1.0, span), 0.0, 1.0) ** 1.35
        alpha = (k * max_alpha).astype(np.uint8)
        arr = np.zeros((h, self.width, 4), dtype=np.uint8)
        arr[..., 3] = np.repeat(alpha, self.width, axis=1)
        return Image.fromarray(arr, mode="RGBA")

    # -- layout -------------------------------------------------------------

    def _build_layout(self, scene: dict) -> TextLayout | None:
        text = str(scene.get("text") or "").strip()
        if not text:
            return None
        style = scene.get("text_style", {})
        safe = self.storyboard.get("video", {}).get("safe_area", {})
        safe_h = float(safe.get("horizontal_ratio", 0.07))
        max_ratio = min(float(style.get("max_width_ratio", 0.86)), 1.0 - 2.0 * safe_h)
        max_lines = int(style.get("max_lines", 2))
        max_width = (self.width * max_ratio) - 18.0
        max_text_height = self.height * 0.27

        chosen: tuple[int, list[str], float, float, int, int] | None = None
        max_size = int(self.height * 0.086)
        min_size = max(12, int(self.height * 0.026))
        for size in range(max_size, min_size - 1, -1):
            font = self._font(size)
            lines = _wrap_text(text, font, max_width)
            if len(lines) > max_lines or not lines:
                continue
            stroke = max(2, int(round(size * 0.095)))
            shadow = max(2, int(round(size * 0.075)))
            pad = stroke + shadow + 8
            line_widths = [font.getlength(line) for line in lines]
            canvas_w = int(math.ceil(max(line_widths) + 2 * pad))
            if canvas_w > self.width * max_ratio + 0.5:
                continue
            ascent, descent = font.getmetrics()
            line_h = int(ascent + descent)
            gap = max(2, int(size * 0.08))
            text_h = len(lines) * line_h + (len(lines) - 1) * gap
            if text_h + 2 * pad > max_text_height:
                continue
            chosen = (size, lines, max(line_widths), text_h, stroke, shadow)
            break
        if chosen is None:
            # Fallback seguro: menor corpo que ainda caiba na largura.
            size = min_size
            font = self._font(size)
            lines = _wrap_text(text, font, max_width)
            chosen = (
                size,
                lines,
                max(font.getlength(line) for line in lines),
                len(lines) * int(sum(font.getmetrics())),
                max(2, int(round(size * 0.095))),
                max(2, int(round(size * 0.075))),
            )

        size, lines, max_line_w, text_h, stroke, shadow = chosen
        font = self._font(size)
        ascent, descent = font.getmetrics()
        line_h = int(ascent + descent)
        gap = max(2, int(size * 0.08))
        pad = stroke + shadow + 8
        canvas_w = int(math.ceil(max_line_w + 2 * pad))
        canvas_h = int(math.ceil(text_h + 2 * pad))
        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        draw = ImageDraw.Draw(canvas, mode="RGBA")

        fill = str(style.get("fill", "#FFF7DF"))
        stroke_fill = str(style.get("stroke", "#080A12"))
        accent = str(style.get("accent", "#F4C542"))
        accent_first = bool(style.get("accent_first_line", True))

        # Sombra colorida deslocada (dá o ar de lettering de Reels).
        for i, line in enumerate(lines):
            line_w = font.getlength(line)
            x = pad + (max_line_w - line_w) / 2 + shadow
            y = pad + i * (line_h + gap) + shadow
            draw.text((x, y), line, font=font, fill=accent, anchor="la")
        # Texto principal com contorno grosso.
        for i, line in enumerate(lines):
            line_w = font.getlength(line)
            x = pad + (max_line_w - line_w) / 2
            y = pad + i * (line_h + gap)
            line_fill = accent if (accent_first and i == 0) else fill
            draw.text(
                (x, y),
                line,
                font=font,
                fill=line_fill,
                stroke_width=stroke,
                stroke_fill=stroke_fill,
                anchor="la",
            )

        y_frac = float(style.get("y", 0.13))
        y = int(round(self.height * y_frac))
        min_top = int(self.height * float(safe.get("top_ratio", 0.09)))
        y = max(y, min_top)
        # Mantém o bloco inteiro dentro do quadro.
        y = min(y, self.height - canvas_h - int(self.height * 0.04))
        return TextLayout(canvas, y)

    def _layout(self, scene: dict) -> TextLayout | None:
        sid = scene["id"]
        if sid not in self._layout_cache:
            self._layout_cache[sid] = self._build_layout(scene)
        return self._layout_cache[sid]

    def _alpha_image(self, scene_id: str, layout: TextLayout, level: int) -> Image.Image:
        key = (scene_id, level)
        if key not in self._alpha_cache:
            alpha = layout.image.getchannel("A").point(lambda v: int(v * level / 16))
            img = layout.image.copy()
            img.putalpha(alpha)
            self._alpha_cache[key] = img
        return self._alpha_cache[key]

    # -- logo de marca ------------------------------------------------------

    def _build_logo(self, scene: dict) -> LogoLayout | None:
        cfg = scene.get("logo")
        if not cfg:
            return None
        raw_path = str(cfg.get("asset", "")).strip()
        if not raw_path:
            raise ValueError(f"cena {scene['id']} tem logo sem asset")
        path = Path(raw_path)
        if not path.is_absolute():
            path = ROOT / path
        if not path.exists():
            raise FileNotFoundError(f"logo não encontrado: {path}")
        src = Image.open(path).convert("RGBA")
        bbox = src.getchannel("A").getbbox()
        if bbox:
            src = src.crop(bbox)
        target_w = max(24, int(round(self.width * float(cfg.get("width_ratio", 0.62)))))
        target_h = max(24, int(round(src.height * target_w / max(1, src.width))))
        # Asset oficial de marca: mantém o recorte do projeto (NEAREST), que
        # preserva a leitura pixelada do vídeo sem sangrar as bordas.
        logo = src.resize((target_w, target_h), Image.Resampling.NEAREST)
        pad = max(10, int(round(target_w * 0.075)))
        card = Image.new("RGBA", (target_w + pad * 2, target_h + pad * 2), (0, 0, 0, 0))
        halo_src = Image.new("RGBA", card.size, (0, 0, 0, 0))
        halo_src.alpha_composite(logo, (pad, pad))
        halo = halo_src.filter(ImageFilter.GaussianBlur(max(3.0, target_w * 0.018)))
        card.alpha_composite(halo, (0, 0))
        card.alpha_composite(halo, (0, 0))
        card.alpha_composite(logo, (pad, pad))
        x = (self.width - card.width) // 2
        y = int(round(self.height * float(cfg.get("y_ratio", 0.47)) - card.height / 2))
        y = max(int(self.height * 0.04), min(y, self.height - card.height - int(self.height * 0.04)))
        return LogoLayout(card, x, y)

    def _logo_layout(self, scene: dict) -> LogoLayout | None:
        sid = scene["id"]
        if sid not in self._logo_cache:
            self._logo_cache[sid] = self._build_logo(scene)
        return self._logo_cache[sid]

    def _logo_alpha_image(self, scene_id: str, layout: LogoLayout, level: int) -> Image.Image:
        key = (scene_id, level)
        if key not in self._logo_alpha_cache:
            alpha = layout.image.getchannel("A").point(lambda v: int(v * level / 16))
            img = layout.image.copy()
            img.putalpha(alpha)
            self._logo_alpha_cache[key] = img
        return self._logo_alpha_cache[key]

    # -- apply --------------------------------------------------------------

    def apply(self, frame: Image.Image, scene: dict, t: float) -> Image.Image:
        style = scene.get("text_style", {})
        rgba = frame.convert("RGBA")
        if style.get("protect_lower_third"):
            ratio = float(style.get("bottom_fade", 0.34))
            fade = self._bottom_fades.get(ratio)
            if fade is None:
                fade = self._make_scrim("bottom", self.height * ratio, 204)
                self._bottom_fades[ratio] = fade
            rgba.alpha_composite(fade, (0, 0))

        logo = self._logo_layout(scene)
        if logo is not None:
            cfg = scene.get("logo", {})
            enter = float(cfg.get("enter", 0.04))
            fade_in = max(0.01, float(cfg.get("fade_in", 0.28)))
            if t >= enter:
                progress = _ease_out_cubic((t - enter) / fade_in)
                if progress > 0.01:
                    level = max(1, int(round(progress * 16)))
                    img = self._logo_alpha_image(scene["id"], logo, level)
                    slide = int(round((1.0 - progress) * self.height * 0.012))
                    rgba.alpha_composite(img, (logo.x, logo.y + slide))

        layout = self._layout(scene)
        if layout is None:
            return rgba.convert("RGB")

        enter = float(style.get("enter", 0.22))
        exit_at = float(style.get("exit", 0.18))
        duration = float(scene.get("duration", 1.0))
        if t < enter:
            return rgba.convert("RGB")
        fade_in = _ease_out_cubic((t - enter) / 0.30)
        fade_out = 1.0
        exit_start = duration - exit_at
        if t > exit_start:
            fade_out = _clamp((duration - t) / max(0.01, exit_at))
        alpha = _clamp(fade_in * fade_out)
        if alpha <= 0.01:
            return rgba.convert("RGB")

        rgba.alpha_composite(self._top_scrim, (0, 0))
        slide = int(round((1.0 - _ease_out_cubic((t - enter) / 0.42)) * self.height * 0.024))
        x = (self.width - layout.image.width) // 2
        y = layout.y + slide
        level = max(1, int(round(alpha * 16)))
        text_img = self._alpha_image(scene["id"], layout, level)
        rgba.alpha_composite(text_img, (x, y))
        return rgba.convert("RGB")


# ---------------------------------------------------------------------------
# Ambiente e frames


def _fmt_version() -> dict[str, str]:
    ffmpeg = shutil.which("ffmpeg")
    ffprobe = shutil.which("ffprobe")
    if not ffmpeg or not ffprobe:
        raise RuntimeError("ffmpeg/ffprobe não encontrados no PATH")
    ffver = subprocess.run(
        [ffmpeg, "-version"], capture_output=True, text=True, check=False
    ).stdout.splitlines()[0]
    return {
        "python": sys.version.split()[0],
        "numpy": np.__version__,
        "pillow": PIL.__version__,
        "ffmpeg": ffver,
        "ffmpeg_path": ffmpeg,
        "ffprobe_path": ffprobe,
    }


def _load_storyboard(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    scenes = data.get("scenes", [])
    if not scenes:
        raise ValueError("storyboard sem cenas")
    for scene in scenes:
        if "id" not in scene or "duration" not in scene:
            raise ValueError(f"cena inválida: {scene!r}")
        if float(scene["duration"]) <= 0:
            raise ValueError(f"duração inválida em {scene['id']}")
    return data


def _frame_counts(storyboard: dict, fps: int) -> list[int]:
    return [max(1, int(round(float(scene["duration"]) * fps))) for scene in storyboard["scenes"]]


def _mode_config(storyboard: dict, mode: str) -> dict:
    try:
        cfg = dict(storyboard["video"]["modes"][mode])
    except KeyError as exc:
        raise ValueError(f"modo desconhecido: {mode}") from exc
    cfg.setdefault("width", 1080)
    cfg.setdefault("height", 1920)
    cfg.setdefault("fps", 60 if mode == "final" else 24)
    cfg.setdefault("crf", 16 if mode == "final" else 20)
    cfg.setdefault("preset", "medium" if mode == "final" else "veryfast")
    cfg.setdefault("output", f"output/{'final_mute' if mode == 'final' else 'preview_vertical'}.mp4")
    return cfg


@dataclass(slots=True)
class RenderTask:
    scene: dict
    start_frame: int
    count: int
    fps: int


_WORKER_CTX: dict[str, Any] = {}


def _init_worker(mode_cfg: dict, storyboard: dict, texture_dir: str) -> None:
    width = int(mode_cfg["width"])
    height = int(mode_cfg["height"])
    _WORKER_CTX["engine"] = VoxelEngine(width, height, texture_dir)
    _WORKER_CTX["builder"] = SceneBuilder(storyboard)
    _WORKER_CTX["overlay"] = TextOverlay(width, height, storyboard)


def _render_task(task: RenderTask) -> list[bytes]:
    engine: VoxelEngine = _WORKER_CTX["engine"]
    builder: SceneBuilder = _WORKER_CTX["builder"]
    overlay: TextOverlay = _WORKER_CTX["overlay"]
    out: list[bytes] = []
    for local_frame in range(task.start_frame, task.start_frame + task.count):
        state = builder.build(task.scene, local_frame, task.fps)
        frame = engine.render(state)
        frame = overlay.apply(frame, task.scene, local_frame / float(task.fps))
        out.append(frame.convert("RGB").tobytes())
    return out


def _make_tasks(storyboard: dict, fps: int, chunk_size: int) -> list[RenderTask]:
    tasks: list[RenderTask] = []
    for scene, total in zip(storyboard["scenes"], _frame_counts(storyboard, fps)):
        start = 0
        while start < total:
            count = min(chunk_size, total - start)
            tasks.append(RenderTask(scene=scene, start_frame=start, count=count, fps=fps))
            start += count
    return tasks


def _workers_default() -> int:
    return max(1, min(4, os.cpu_count() or 1))


def _render_video(
    storyboard: dict,
    mode_cfg: dict,
    mode: str,
    texture_dir: Path,
    output_path: Path,
    workers: int,
) -> int:
    width = int(mode_cfg["width"])
    height = int(mode_cfg["height"])
    fps = int(mode_cfg["fps"])
    frames_total = sum(_frame_counts(storyboard, fps))
    chunk_size = 2 if mode == "final" else 4
    tasks = _make_tasks(storyboard, fps, chunk_size)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    ffmpeg_log = output_path.parent / f".ffmpeg_{mode}.log"
    log_handle = ffmpeg_log.open("w", encoding="utf-8")
    cmd = [
        shutil.which("ffmpeg") or "ffmpeg",
        "-hide_banner",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        f"{width}x{height}",
        "-r",
        str(fps),
        "-i",
        "-",
        "-an",
        "-c:v",
        "libx264",
        "-preset",
        str(mode_cfg["preset"]),
        "-crf",
        str(mode_cfg["crf"]),
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(output_path),
    ]

    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=log_handle,
    )
    workers = max(1, workers)
    prefetch = max(workers + 2, 4)
    done = 0
    started = time.perf_counter()
    ctx = mp.get_context("fork") if hasattr(mp, "get_context") and sys.platform.startswith("linux") else mp.get_context()
    try:
        with ProcessPoolExecutor(
            max_workers=workers,
            mp_context=ctx,
            initializer=_init_worker,
            initargs=(mode_cfg, storyboard, str(texture_dir)),
        ) as pool:
            task_iter = iter(tasks)
            in_flight: deque = deque()
            for _ in range(prefetch):
                try:
                    in_flight.append(pool.submit(_render_task, next(task_iter)))
                except StopIteration:
                    break
            while in_flight:
                future = in_flight.popleft()
                frames = future.result()
                for frame_bytes in frames:
                    if proc.stdin is None:
                        raise RuntimeError("stdin do ffmpeg indisponível")
                    proc.stdin.write(frame_bytes)
                    done += 1
                try:
                    in_flight.append(pool.submit(_render_task, next(task_iter)))
                except StopIteration:
                    pass
                elapsed = max(0.001, time.perf_counter() - started)
                rate = done / elapsed
                pct = 100.0 * done / frames_total
                print(
                    f"\r[{mode}] {done}/{frames_total} frames ({pct:5.1f}%) "
                    f"| {rate:5.1f} fps render",
                    end="",
                    flush=True,
                )
        print()
    except BaseException:
        proc.kill()
        raise
    finally:
        if proc.stdin is not None:
            try:
                proc.stdin.close()
            except Exception:
                pass
        returncode = proc.wait()
        log_handle.close()

    if returncode != 0:
        tail = ""
        if ffmpeg_log.exists():
            tail = "\n".join(ffmpeg_log.read_text(encoding="utf-8", errors="replace").splitlines()[-25:])
        raise RuntimeError(f"ffmpeg falhou (código {returncode})\n{tail}")
    if ffmpeg_log.exists():
        ffmpeg_log.unlink()
    if not output_path.exists() or output_path.stat().st_size == 0:
        raise RuntimeError(f"ffmpeg não gerou um arquivo válido: {output_path}")
    return done


# ---------------------------------------------------------------------------
# Timeline markers


def _timecode(seconds: float) -> str:
    ms = int(round(seconds * 1000))
    h, rem = divmod(ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def build_timeline(storyboard: dict, mode_cfg: dict, mode: str, output_path: Path) -> dict:
    fps = int(mode_cfg["fps"])
    scene_frames = _frame_counts(storyboard, fps)
    total_frames = sum(scene_frames)
    duration = total_frames / fps
    scenes_meta = []
    markers: list[dict] = []
    cursor = 0

    for index, (scene, count) in enumerate(zip(storyboard["scenes"], scene_frames)):
        start = cursor / fps
        end = (cursor + count) / fps
        sid = scene["id"]
        style = scene.get("text_style", {})
        meta = {
            "index": index,
            "id": sid,
            "title": scene.get("title", sid),
            "start": round(start, 4),
            "end": round(end, 4),
            "duration": round(count / fps, 4),
            "frames": count,
            "text": scene.get("text", ""),
            "palette": scene.get("palette", "royal"),
        }
        if scene.get("logo"):
            meta["logo_asset"] = scene["logo"].get("asset", "")
        scenes_meta.append(meta)
        markers.append(
            {
                "id": f"{sid}_start",
                "type": "scene_start",
                "scene": sid,
                "scene_index": index,
                "label": f"Cena {index + 1} — {scene.get('title', sid)}",
                "time": round(start, 4),
                "timecode": _timecode(start),
            }
        )
        cues = scene.get("cues", [])
        has_text_cue = any(cue.get("type") == "text" for cue in cues)
        enter = float(style.get("enter", 0.22))
        if scene.get("text") and not has_text_cue:
            markers.append(
                {
                    "id": f"{sid}_text_enter",
                    "type": "text_enter",
                    "scene": sid,
                    "local_time": round(enter, 4),
                    "label": "Texto entra na tela",
                }
            )
        for cue in cues:
            markers.append(
                {
                    "id": f"{sid}_{cue.get('id', cue.get('label', 'cue'))}",
                    "type": cue.get("type", "event"),
                    "scene": sid,
                    "scene_index": index,
                    "local_time": round(float(cue.get("offset", 0.0)), 4),
                    "label": cue.get("label", cue.get("id", "evento")),
                    "narration_hint": cue.get("narration_hint", ""),
                    "sfx_hint": cue.get("sfx_hint", ""),
                }
            )
        markers.append(
            {
                "id": f"{sid}_end",
                "type": "scene_end",
                "scene": sid,
                "scene_index": index,
                "label": f"Fim da cena {index + 1}",
                "time": round(end, 4),
                "timecode": _timecode(end),
            }
        )
        cursor += count

    # Resolve tempos absolutos.
    for marker in markers:
        if "time" not in marker:
            marker["time"] = round(float(marker.get("local_time", 0.0)) + _scene_start(marker["scene"], storyboard, fps), 4)
            marker.pop("local_time", None)
        marker["timecode"] = _timecode(float(marker["time"]))
        marker["frame"] = int(round(float(marker["time"]) * fps))
        marker["frame_preview_24"] = int(round(float(marker["time"]) * 24))
        marker["frame_final_60"] = int(round(float(marker["time"]) * 60))

    type_order = {"scene_end": 0, "scene_start": 1}
    markers.sort(key=lambda m: (float(m["time"]), type_order.get(m["type"], 2), m["id"]))

    return {
        "schema_version": 1,
        "project": storyboard.get("title", "O Rei da Impressora"),
        "slug": storyboard.get("slug", ""),
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "generator": "src/render_pipeline.py",
        "mode": mode,
        "video": {
            "output": str(output_path.relative_to(ROOT)) if output_path.is_relative_to(ROOT) else str(output_path),
            "width": int(mode_cfg["width"]),
            "height": int(mode_cfg["height"]),
            "fps": fps,
            "duration": round(duration, 4),
            "total_frames": total_frames,
            "codec": "h264",
            "pixel_format": "yuv420p",
            "audio": False,
            "audio_flag": "-an",
        },
        "safe_area": storyboard.get("video", {}).get("safe_area", {}),
        "scenes": scenes_meta,
        "markers": markers,
    }


def _scene_start(scene_id: str, storyboard: dict, fps: int) -> float:
    cursor = 0
    for scene, count in zip(storyboard["scenes"], _frame_counts(storyboard, fps)):
        if scene["id"] == scene_id:
            return cursor / fps
        cursor += count
    raise KeyError(scene_id)


def write_timeline(
    storyboard: dict,
    mode_cfg: dict,
    mode: str,
    output_path: Path,
    timeline_path: Path,
) -> dict:
    data = build_timeline(storyboard, mode_cfg, mode, output_path)
    timeline_path.parent.mkdir(parents=True, exist_ok=True)
    with timeline_path.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
        fh.write("\n")
    return data


def probe_video(path: Path, expected: dict) -> dict:
    ffprobe = shutil.which("ffprobe")
    if not ffprobe:
        raise RuntimeError("ffprobe não encontrado")
    proc = subprocess.run(
        [
            ffprobe,
            "-v",
            "error",
            "-show_streams",
            "-show_format",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"ffprobe falhou: {proc.stderr.strip()}")
    data = json.loads(proc.stdout)
    streams = data.get("streams", [])
    video = next((s for s in streams if s.get("codec_type") == "video"), None)
    audio = [s for s in streams if s.get("codec_type") == "audio"]
    if video is None:
        raise RuntimeError("vídeo sem stream de imagem")
    if audio:
        raise RuntimeError("vídeo gerado contém áudio, mas deveria ser mudo (-an)")
    if int(video.get("width", 0)) != int(expected["width"]) or int(video.get("height", 0)) != int(expected["height"]):
        raise RuntimeError(
            f"resolução inesperada: {video.get('width')}x{video.get('height')} "
            f"(esperado {expected['width']}x{expected['height']})"
        )
    raw_fps = str(video.get("r_frame_rate", "0/1"))
    try:
        num, den = (int(part) for part in raw_fps.split("/", 1))
        actual_fps = num / den if den else 0.0
    except (TypeError, ValueError, ZeroDivisionError):
        actual_fps = 0.0
    if abs(actual_fps - float(expected["fps"])) > 0.01:
        raise RuntimeError(f"fps inesperado: {raw_fps} (esperado {expected['fps']})")
    fmt = data.get("format", {})
    return {
        "codec": video.get("codec_name"),
        "width": video.get("width"),
        "height": video.get("height"),
        "fps": video.get("r_frame_rate"),
        "pix_fmt": video.get("pix_fmt"),
        "duration": float(fmt.get("duration", 0.0)),
        "size_bytes": int(fmt.get("size", 0)),
        "audio_streams": len(audio),
    }


# ---------------------------------------------------------------------------


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Renderiza o curta vertical O Rei da Impressora.")
    parser.add_argument("--mode", choices=("preview", "final"), default="preview")
    parser.add_argument("--storyboard", default=str(DEFAULT_STORYBOARD))
    parser.add_argument("--output-dir", default=str(DEFAULT_OUTPUT_DIR))
    parser.add_argument("--texture-dir", default=str(DEFAULT_TEXTURE_DIR))
    parser.add_argument("--workers", type=int, default=_workers_default())
    parser.add_argument("--regen-textures", action="store_true")
    parser.add_argument("--quiet", action="store_true")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = _parse_args(argv)
    storyboard_path = Path(args.storyboard).resolve()
    output_dir = Path(args.output_dir).resolve()
    texture_dir = Path(args.texture_dir).resolve()
    storyboard = _load_storyboard(storyboard_path)
    mode_cfg = _mode_config(storyboard, args.mode)
    output_path = (ROOT / mode_cfg["output"]).resolve() if not Path(mode_cfg["output"]).is_absolute() else Path(mode_cfg["output"])
    if output_path.parent != output_dir:
        output_path = output_dir / output_path.name
    timeline_path = output_dir / "timeline_markers.json"

    versions = _fmt_version()
    print(
        f"[env] Python {versions['python']} | numpy {versions['numpy']} | "
        f"Pillow {versions['pillow']} | {versions['ffmpeg'].split(' Copyright')[0]}"
    )
    if args.regen_textures:
        generate_textures(texture_dir, force=True)
    else:
        ensure_textures(texture_dir)
    print(
        f"[mode] {args.mode}: {mode_cfg['width']}x{mode_cfg['height']} @ {mode_cfg['fps']} fps "
        f"| crf {mode_cfg['crf']} | preset {mode_cfg['preset']} | áudio desligado (-an)"
    )
    print(f"[story] {len(storyboard['scenes'])} cenas | {sum(float(s['duration']) for s in storyboard['scenes']):.1f}s")

    started = time.perf_counter()
    done = _render_video(
        storyboard,
        mode_cfg,
        args.mode,
        texture_dir,
        output_path,
        max(1, args.workers),
    )
    timeline = write_timeline(storyboard, mode_cfg, args.mode, output_path, timeline_path)
    probe = probe_video(output_path, mode_cfg)
    elapsed = time.perf_counter() - started
    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(
        f"[ok] {done} frames | {probe['duration']:.3f}s | {probe['codec']} "
        f"{probe['width']}x{probe['height']} @ {probe['fps']} | "
        f"áudio: {probe['audio_streams']} streams | {size_mb:.2f} MB"
    )
    print(f"[out] {output_path}")
    print(f"[timeline] {timeline_path} ({len(timeline['markers'])} markers)")
    print(f"[done] {elapsed:.1f}s de render")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
