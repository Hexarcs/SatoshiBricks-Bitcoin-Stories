# TEMPLATE — SatoshiBricks (Bitcoin Stories)

Este projeto é um template: o motor 3D, o áudio, as legendas e o render
ficam congelados; cada vídeo é uma **config + cenas** em
`src/videos/<slug>/`.

## Regra de ouro para economizar tokens

Para um vídeo novo, leia apenas:

1. `TEMPLATE.md` (este arquivo)
2. `PRESETS.md`
3. `src/videos/<slug>/video.config.json`

Não leia `src/engine/render.ts`, `kit.ts` ou `scenes.ts` a menos que vá
alterar o motor. Use `PRESETS.md` como catálogo.

## Fluxo rápido

```bash
# 1. Scaffold a partir de um vídeo existente
npm run new-video -- meu-video --from=rei-da-impressora --title="Meu Vídeo"

# 2. Editar narração, overlays e builders
#    src/videos/meu-video/video.config.json

# 3. Gerar áudio + meta (consome créditos ElevenLabs se o texto for novo)
npm run audio -- meu-video

# 4. Registrar no src/videos/index.ts (o scaffolder imprime o snippet)

# 5. Validar config/meta/áudio/frames + stills
npm run validate -- meu-video

# 6. Renderizar
npm run render:video -- meu-video
```

O `Root.tsx` registra automaticamente todos os vídeos de `VIDEOS`, exceto
os que têm componente próprio (ex.: `LojistaSemSplitPayment`,
`ElisaoVsSonegacao`).

## Estrutura de um vídeo

```
src/videos/<slug>/
  video.config.json     fonte de verdade do vídeo
  meta.json             gerado pelo áudio (não editar à mão)
  scenes.ts             builders customizados (opcional)
  props.ts              objetos/ambiente customizados (opcional)
public/videos/<slug>/
  audio/cena1.mp3 ...   narração (ou config.audioDir)
out/<slug>.mp4          render final (config.output)
```

Vídeos podem sobrescrever os caminhos:

```json
{
  "audioDir": "audio",
  "metaFile": "src/data/lojista-audios-meta.json",
  "output": "out/lojista-sem-split-payment.mp4"
}
```

## Contrato do `video.config.json`

| Campo | Descrição |
|---|---|
| `id` | ID da composição no Remotion (PascalCase, único) |
| `slug` | pasta do vídeo, minúsculo com hífen |
| `title` / `kicker` | título e linha pequena das legendas |
| `width` / `height` / `fps` | formato do vídeo |
| `paddingFrames` | respiro após cada áudio (padrão 12) |
| `audioDir` | pasta pública do áudio (padrão `videos/<slug>/audio`) |
| `metaFile` | caminho do meta (padrão `src/videos/<slug>/meta.json`) |
| `output` | caminho do MP4 final (padrão `out/<slug>.mp4`) |
| `voice.id` / `voice.model` | voz ElevenLabs; `ELEVENLABS_VOICE_ID` sobrescreve |
| `outro` | `{frames, logo, tagline}` — encerramento de marca |
| `scenes[]` | `{id, builder, title, narration, overlay}` |
| `validationFrames` | stills de validação (`frame` absoluto ou `scene` + `at`) |

`narration` é o texto enviado ao ElevenLabs. `overlay` é o que aparece na
tela:

```json
{
  "lines": [
    {"text": "PRIMEIRA LINHA"},
    {"text": "SEGUNDA LINHA", "accent": true}
  ],
  "sub": "subtítulo curto",
  "accent": "#f7931a",
  "variant": "cta"
}
```

Variantes de legenda: `cta` (pílula laranja) e `chaos` (medidor de
confiança). Sem variante, legenda padrão.

## Builders

- `builder` pode ser um preset do motor (`trono`, `inflacao`, `circulo`,
  `dignidade`, `cta`, `caos`) ou uma chave do `scenes.ts` do vídeo.
- Para cenas novas, copie um vídeo com `--from=lojista-sem-split-payment`
  e edite `scenes.ts`/`props.ts`.
- O mapa exportado (`algumaCoisaBuilders`) precisa ser passado como
  `builders` no registro de `src/videos/index.ts`.

## Áudio

- O script lê `ELEVENLABS_API_KEY` do `.env`/ambiente.
- Se o MP3 já existe (>= 4 KB), ele **não regenera** — apenas mede e
  reescreve o meta.
- Para regerar: `node scripts/generate-audio.mjs --video=<slug> --force`.
- O meta é a fonte de duração; nunca edite `durationInFrames` à mão.
- `durationInFrames = ceil(segundos × fps) + paddingFrames`.

## Validação

```bash
node scripts/validate-video.mjs <slug>
```

Confere:

- config x meta (slug, fps, cenas, outro, padding);
- cada MP3 com `ffprobe`;
- `durationInFrames` recalculado;
- soma das cenas + outro = total;
- typecheck;
- stills de `validationFrames` em `out/<slug>/validation/`.

## Render

```bash
node scripts/render-video.mjs <slug>
node scripts/render-video.mjs <slug> --crf=18 --concurrency=1
```

Usa `config.output`, H.264, `yuv420p`, AAC e `--concurrency=2` por padrão.
`out/` é ignorado pelo git.

## Armadilhas

- **Meta não existe:** rode `npm run audio -- <slug>` antes de importar o
  vídeo no `src/videos/index.ts`.
- **Duração mudou:** regenere o áudio/meta; não ajuste frames à mão.
- **Composição não aparece:** confira `VIDEOS` em `src/videos/index.ts`.
- **Cena desconhecida:** confira a chave `builder` e o mapa `builders`.
- **Novo vídeo com componente próprio:** crie
  `src/compositions/<Id>.tsx` e registre explicitamente no `Root.tsx`
  (como `LojistaSemSplitPayment` e `ElisaoVsSonegacao`).
- **Créditos ElevenLabs:** `--force` regera todos os MP3 do vídeo.

## O que NÃO fazer

- Não introduza Three.js/React Three Fiber: o motor é Canvas 2D próprio.
- Não mova o áudio/meta sem atualizar `audioDir`/`metaFile`.
- Não edite `node_modules`, `out/` ou `.env` para "resolver" render.
- Não altere o motor para uma cena específica; use builder/props do vídeo.
