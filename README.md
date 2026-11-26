# SatoshiBricks — Bitcoin Stories

**Little blocks. Hard money.**

[Read in Portuguese (BR)](#português-br)

SatoshiBricks is a Bitcoin-native voxel video engine built with Remotion
and a custom Canvas 2D renderer. It turns economic ideas into short
vertical films (1080×1920, 30 fps, H.264/AAC) starring blocky characters,
orange coins, and dark-wood rooms — with ElevenLabs narration, captions,
and a branded outro. Repository: `SatoshiBricks-Bitcoin-Stories`.

## Português (BR)

SatoshiBricks é uma engine de vídeos voxel nativa em Bitcoin, feita com
Remotion e um renderizador próprio em Canvas 2D. Transforma ideias
econômicas em curtas verticais (1080×1920, 30 fps, H.264/AAC) com
personagens de bloco, moedas laranja e cenários de madeira escura — com
narração ElevenLabs, legendas e encerramento de marca sincronizados.

O projeto agora tem três composições e uma estrutura de template:
**motor congelado + config por vídeo + scripts de áudio/validação/render**.

## Saídas

| Vídeo | Arquivo | Duração | Frames |
|---|---|---|---|
| O Rei da Impressora | `out/rei-da-impressora-com-audio.mp4` | 71,37 s | 2141 |
| Lojista sem Split Payment | `out/lojista-sem-split-payment.mp4` | 61,43 s | 1843 |
| Elisão vs. Sonegação | `out/elisao-vs-sonegacao.mp4` | 59,10 s | 1773 |

Stills de validação:

- Rei: `out/validation-cena-principal.png`, `out/validation-caos.png`,
  `out/validation-hexarcs.png`.
- Lojista: `out/lojista-sem-split-payment/validation/caixa-travado.png`,
  `.../pagamento-bitcoin.png`, `.../hexarcs.png`.
- Elisão: `out/elisao-vs-sonegacao/validation/zzz.png`,
  `.../tanque.png`, `.../hexarcs.png`.

## Estrutura

```
src/engine/                 motor 3D Canvas 2D + kit (congelado)
src/components/             VoxelStage, CaptionLayer, BrandOutro
src/video/                  VideoComposition genérica, tipos, timeline
src/videos/index.ts         registro de vídeos (config + meta + builders)
src/videos/rei-da-impressora/
  video.config.json         roteiro, overlays, voz e outro
  meta.json                 durações geradas pelo áudio
src/videos/lojista-sem-split-payment/
  video.config.json
  scenes.ts / props.ts      seis cenas e objetos do lojista
src/videos/elisao-vs-sonegacao/
  video.config.json
  scenes.ts / props.ts      seis cenas, agente, tanque e Zzz
src/compositions/           wrappers de composição customizados
src/Root.tsx                registra as composições
public/videos/.../audio/    áudio do Rei (staticFile)
public/audio/               áudio do Lojista (staticFile)
scripts/generate-audio.mjs  TTS + ffprobe + meta por slug
scripts/validate-video.mjs  config/meta/áudio/frames + stills
scripts/render-video.mjs    render por slug
scripts/new-video.mjs       scaffold de novo vídeo
TEMPLATE.md                 guia do template
PRESETS.md                  catálogo de cenas/objetos
CLAUDE.md                   instruções para agentes
DESCRIPTIONS.md             copy para GitHub/YouTube (EN first, PT-BR)
```

## Cenas

### O Rei da Impressora

| Cena | Áudio | Segundos | Frames |
|---|---|---|---|
| 1 — O Trono / lanche encolhendo | `cena1.mp3` | 5,851 | 188 |
| 2 — Impressora / dinheiro do nada | `cena2.mp3` | 14,864 | 458 |
| 3 — Círculo fechado | `cena3.mp3` | 13,322 | 412 |
| 4 — Regra, autonomia e dignidade | `cena4.mp3` | 14,472 | 447 |
| 5 — Chamada para ação | `cena5.mp3` | 7,758 | 245 |
| 6 — Caos no reinado | `cena6.mp3` | 10,632 | 331 |
| Hexarcs | silêncio | 2,000 | 60 |
| **Total** | | **71,367** | **2141** |

### Lojista sem Split Payment

| Cena | Áudio | Segundos | Frames |
|---|---|---|---|
| 1 — Caixa travado | `lojista_cena1.mp3` | 6,818 | 217 |
| 2 — Split payment picotando | `lojista_cena2.mp3` | 10,475 | 327 |
| 3 — Pagamento direto em ₿ | `lojista_cena3.mp3` | 9,273 | 291 |
| 4 — Clareza e contador | `lojista_cena4.mp3` | 10,292 | 321 |
| 5 — Elisão vs. sonegação | `lojista_cena5.mp3` | 9,378 | 294 |
| 6 — CTA da loja | `lojista_cena6.mp3` | 10,684 | 333 |
| Hexarcs | silêncio | 2,000 | 60 |
| **Total** | | **61,433** | **1843** |

### Elisão vs. Sonegação

| Cena | Áudio | Segundos | Frames |
|---|---|---|---|
| 1 — Elisão ≠ sonegação | `elisao_cena1.mp3` | 7,184 | 228 |
| 2 — Usar a regra a seu favor | `elisao_cena2.mp3` | 9,091 | 285 |
| 3 — Esconder é risco | `elisao_cena3.mp3` | 8,908 | 280 |
| 4 — Agente e Zzz | `elisao_cena4.mp3` | 8,255 | 260 |
| 5 — Reforços e tanque | `elisao_cena5.mp3` | 11,285 | 351 |
| 6 — Cabeça fria | `elisao_cena6.mp3` | 9,874 | 309 |
| Hexarcs | silêncio | 2,000 | 60 |
| **Total** | | **59,100** | **1773** |

Cada cena usa `Math.ceil(segundos × fps) + paddingFrames` (12 frames de
respiro). O total é a soma exata das cenas + 60 frames da Hexarcs.

## Comandos

```bash
npm install
npm run typecheck
npm run compositions

# áudio de um vídeo (só gera o que falta)
npm run audio -- <slug>

# validação completa (ffprobe, math de frames, typecheck e stills)
npm run validate -- <slug>

# render final (usa config.output)
npm run render:video -- <slug>
npm run render:video -- <slug> --crf=18 --concurrency=1

# novo vídeo a partir de um existente
npm run new-video -- <slug> --from=rei-da-impressora --title="Título"
```

Atalho legado: `npm run render` renderiza o Rei.

## Template

- `TEMPLATE.md` — fluxo, contrato da config, armadilhas e o que não mexer.
- `PRESETS.md` — catálogo de cenas do Rei, Lojista e Elisão, objetos e
  contrato de `SceneSpec`.
- `CLAUDE.md` — regras para futuros agentes: ler só a config e o catálogo,
  manter o motor congelado, não regerar áudio sem necessidade.
- `DESCRIPTIONS.md` — copy pack para GitHub/YouTube/canal, em inglês com
  alternativa PT-BR (repo, README, bio e os três vídeos).

## Áudio

- Lê `ELEVENLABS_API_KEY` e `ELEVENLABS_VOICE_ID` do ambiente ou `.env`.
- A voz padrão vem de `voice.id` na config; o env sobrescreve.
- MP3 existentes são mantidos; use `--force` para regerar (consome
  créditos).
- O meta é a fonte de duração; não edite `durationInFrames` à mão.
- Não há faixa de áudio no canvas: o áudio entra via `<Audio>` em cada
  `Series.Sequence`.

## Git e artefatos

- Baseline: commit `033dfe0`.
- `node_modules/`, `out/`, `.env`, logs e `rei-da-impressora/output/` são
  ignorados.
- O MP4 final fica fora do git; áudio/meta/config continuam versionáveis.

O projeto Python original em `rei-da-impressora/` foi mantido intacto
(apenas paleta de texturas e logo foram reaproveitados). A engine do
template é a versão Remotion/Canvas 2D, não Three.js.
