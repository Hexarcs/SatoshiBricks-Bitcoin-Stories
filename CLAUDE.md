# CLAUDE.md — SatoshiBricks (Bitcoin Stories)

## O que é este projeto

**SatoshiBricks — Bitcoin Stories** é um template de vídeos verticais voxel
(1080×1920, 30 fps) em **Remotion + engine 3D própria em Canvas 2D**. Não
usa Three.js/React Three Fiber. Cada vídeo é uma config + cenas; o motor,
as legendas, o áudio e o render são compartilhados.

## Leia primeiro (economia de contexto)

Para criar/editar um vídeo, leia apenas:

1. `TEMPLATE.md`
2. `PRESETS.md`
3. `src/videos/<slug>/video.config.json`
4. `src/videos/<slug>/scenes.ts` (só se houver cena customizada)

**Não leia `src/engine/render.ts`, `src/engine/kit.ts` ou
`src/engine/scenes.ts`** a menos que a tarefa seja alterar o motor. Use
`PRESETS.md` como catálogo.

## Vídeos existentes

| Slug | Composição | Áudio | Meta | Output |
|---|---|---|---|---|
| `rei-da-impressora` | `ReiDaImpressora` | `public/videos/rei-da-impressora/audio/` | `src/videos/rei-da-impressora/meta.json` | `out/rei-da-impressora-com-audio.mp4` |
| `lojista-sem-split-payment` | `LojistaSemSplitPayment` | `public/audio/lojista_cena*.mp3` | `src/data/lojista-audios-meta.json` | `out/lojista-sem-split-payment.mp4` |
| `elisao-vs-sonegacao` | `ElisaoVsSonegacao` | `public/audio/elisao_cena*.mp3` | `src/data/elisao-audios-meta.json` | `out/elisao-vs-sonegacao.mp4` |

O Rei usa presets do motor (`trono`, `inflacao`, `circulo`, `dignidade`,
`cta`, `caos`). O Lojista usa builders customizados em
`src/videos/lojista-sem-split-payment/scenes.ts`. O Elisão usa builders
customizados em `src/videos/elisao-vs-sonegacao/scenes.ts` (agente, Zzz,
tanque em blocos). Ambos são registrados como `builders` em
`src/videos/index.ts`.

## Arquitetura

```
src/engine/                 motor 3D Canvas 2D + kit (congelado)
src/components/             VoxelStage, CaptionLayer, BrandOutro
src/video/                  VideoComposition genérica, tipos, timeline
src/videos/index.ts         registro de vídeos (config + meta + builders)
src/videos/<slug>/          config, meta, scenes.ts/props.ts opcionais
src/compositions/           wrappers de composição customizados
src/Root.tsx                registra composições
public/                     áudio e assets servidos por staticFile
out/                        renders e stills (ignorado pelo git)
```

## Comandos

```bash
npm run typecheck
npm run compositions
npm run audio -- <slug>                 # gera/atualiza MP3 + meta
npm run validate -- <slug>              # config/meta/áudio/frames + stills
npm run render:video -- <slug>          # render final
npm run new-video -- <slug> --from=rei-da-impressora --title="Título"
```

O script de áudio só gera MP3 se o arquivo não existir (ou com
`--force`). Áudio é caro: não regenere sem mudar a narração.

## Regras

- **Motor congelado:** não altere `src/engine/render.ts` para uma cena
  específica. Use builders do vídeo, `props.ts` e `kit.ts`.
- **Fonte de verdade:** narração/overlays/builders ficam em
  `video.config.json`. Não duplique textos em outros arquivos.
- **Meta é gerado:** não edite `durationInFrames`, `startFrame` ou
  `totalFrames` à mão. Rode o áudio novamente.
- **Duração:** `ceil(segundos × fps) + paddingFrames` (padrão 12).
- **Encerramento:** `config.outro.frames` (60 = 2 s) + logo/tagline.
- **Composição:** `Root.tsx` registra automaticamente os vídeos de
  `VIDEOS`; composições com componente próprio (ex.: Lojista, Elisão) são
  registradas explicitamente.
- **Validação:** antes de renderizar, rode `node scripts/validate-video.mjs
  <slug>`. Ele confere ffprobe, math de frames, typecheck e stills.
- **Saída:** `out/` é ignorado pelo git. O MP4 final é um artefato local.
- **Git:** o baseline é o commit `033dfe0`. Só faça commit quando o
  usuário pedir.
- **Sem Three.js:** mantenha a engine Canvas 2D.

## Criar um vídeo novo

1. `npm run new-video -- <slug> --from=rei-da-impressora --title="..."`
   (ou `--from=lojista-sem-split-payment` / `--from=elisao-vs-sonegacao`
   para herdar as cenas e os props desses vídeos).
2. Editar `src/videos/<slug>/video.config.json` (narração, overlays,
   builders).
3. Editar `src/videos/<slug>/scenes.ts` apenas se precisar de visual novo.
4. `npm run audio -- <slug>` (cria o meta).
5. Adicionar imports/entrada em `src/videos/index.ts` (o scaffolder
   imprime o snippet).
6. `npm run validate -- <slug>`.
7. `npm run render:video -- <slug>`.

Se o vídeo precisar de componente próprio, crie
`src/compositions/<Id>.tsx` e registre explicitamente no `Root.tsx`.

## Convenções visuais

- Safe zone: legendas começam em ~176 px do topo, margem lateral 7%.
- Madeira escura: `#26160d`, `#3b2314`, `#4b2b17`, `#6b3f22`.
- Bitcoin: `#f7931a` / `#ffb340`; conformidade: `#7ed957`; risco:
  `#d63b32`.
- Voxels são caixas alinhadas aos eixos (sem rotação). Use `tag`, `coin`,
  `line` e `text` como billboards.
- Partículas/painéis são desenhados depois dos voxels; evite cobrir
  rostos com tags.

## Armadilhas comuns

- `meta.json` não existe: rode o áudio antes de importar o vídeo no
  registry.
- Áudio antigo: o script mantém o MP3; use `--force` só se o texto mudou.
- Cena desconhecida: confira a chave `builder` e o mapa `builders`.
- Composição duplicada: não registre o mesmo slug no mapa genérico e
  explicitamente no `Root`.
- Stills: use os caminhos de `config.validationFrames`; o validador
  coloca em `out/<slug>/validation/`.
