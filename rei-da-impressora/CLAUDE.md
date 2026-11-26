# O Rei da Impressora — regras do projeto

Vídeo vertical voxel/Minecraft, feito **100% em Python puro** com `numpy`,
`Pillow` e `ffmpeg` chamado via `subprocess`. Não introduza dependências
externas de renderização (Three.js, Blender, MoviePy, PIL-SIMD etc.).

## Formato final

- **9:16 vertical**: `1080x1920` no modo `final`, `540x960` no modo `preview`.
- `final`: **60 fps**, H.264 (`libx264`), `yuv420p`, `-movflags +faststart`.
- `preview`: **24 fps**, H.264 mais rápido, para iteração.
- Pixel art / voxel crocante: **toda** operação de redimensionamento usa
  `Image.Resampling.NEAREST`. Nunca use `BILINEAR`, `BICUBIC` ou `LANCZOS`
  em texturas, frames ou overlays.
- Nada de antialias geométrico nos cubos; as bordas devem ficar em pixels
  inteiros. Fontes podem usar o rasterizador do Pillow, mas com contorno
  grosso para leitura em tela pequena.

## Áudio

- A renderização atual é **muda** e sempre passa `-an` ao `ffmpeg`.
- O pipeline grava automaticamente `output/timeline_markers.json` com
  timestamps de cada cena, texto e evento de VFX/câmera. Esse arquivo é a
  fonte para sincronizar narração e SFX depois. Ao mover uma cena, ajustar
  uma entrada de texto ou um cue, os markers devem acompanhar o JSON de
  storyboard, não ser editados à mão.
- Marcadores incluem `time`, `frame` no fps atual, e referências de frame
  para 24 e 60 fps.

## Storyboard e câmera

- `config/storyboard.json` é a única fonte de duração, ordem, textos, cores
  e cues das cenas. Os seis capítulos são:
  1. `trono` (~4 s)
  2. `atolamento` (~6 s)
  3. `modo_turbo` (~6 s)
  4. `reinado` (~4 s)
  5. `inflacao` (~4 s) — o caos econômico derruba a ordem do reino
  6. `hexarcs_outro` (~2 s) — assinatura final, sempre nos últimos 2 s
- O vídeo completo tem **26 s**. A cena de logo é a última e usa
  `assets/brand/hexarcs.png`; o arquivo original enviado em
  `output/hexarcs.png` não deve ser apagado.
- Textos de overlay devem respeitar margem horizontal de **7%** e a safe
  area superior. Nunca deixe texto invadir a borda lateral.
- A cena `reinado` precisa manter o terço inferior limpo para legenda/CTA
  futura. Não coloque overlay ali.
- Câmera pode orbitar, fazer pan, zoom, roll leve e shake. O shake é
  normalizado pela altura do quadro (funciona em preview e final) e não
  deve sacudir o texto de UI.

## Arquitetura

```
config/storyboard.json   timeline, textos, logo e cues
assets/textures/         texturas 16x16 geradas
assets/brand/            asset oficial da marca (logo Hexarcs)
src/gen_textures.py      texturas 16x16 -> assets/textures/
src/voxel_engine.py      projeção, z-sort, sombreamento, render
src/scene_builder.py     estado de cada cena em função de t
src/render_pipeline.py   paralelização, overlay de texto/logo, ffmpeg, markers
Makefile                 make preview / make final
```

- Cubos são a unidade de cena: `(x, y, z, texture_key)`, com escala
  opcional para caixas. O eixo **Y é para cima**, o personagem olha para
  **+Z**, e a câmera orbital fica inicialmente em **+X/+Z**.
- O renderer usa **painter's algorithm** (z-sort do fundo para a frente),
  backface culling e shading por face: topo mais claro, +Z médio, +X
  escuro, faces traseiras ainda mais escuras.
- As texturas de 16x16 são a paleta real dos cubos: cada face mistura a
  cor média da textura com um pixel amostrado de forma determinística.
  Isso cria variação sem quebrar a estética de blocos.
- Nada de estado aleatório global no render: use seeds determinísticas a
  partir do tempo/frame para que preview, final e rerenders sejam
  reproduzíveis e paralelizáveis.
- O modo paralelo usa `ProcessPoolExecutor` e entrega frames em ordem para
  o stdin do `ffmpeg`; não acumule todos os frames em memória.

## Comandos

```bash
make preview   # output/preview_vertical.mp4 + timeline_markers.json
make final     # output/final_mute.mp4     + timeline_markers.json
make textures  # regenera as texturas 16x16
make clean     # remove artefatos de output
```

## Checklist antes de entregar

- `ffmpeg`, `ffprobe`, `numpy` e `Pillow` disponíveis.
- Preview gera `output/preview_vertical.mp4` **sem faixa de áudio**.
- `output/timeline_markers.json` existe e cobre as 6 cenas com tempos.
- Conferir frames de cada cena (título legível, sem overflow lateral).
- Confirmar que a área inferior de `reinado` está visualmente livre.
- Confirmar que a cena `inflacao` mostra o caos e que o logo Hexarcs ocupa
  exatamente os **últimos 2 segundos**.
