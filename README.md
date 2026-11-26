# O Rei da Impressora — vídeo com narração

Vídeo vertical 1080×1920 (9:16), 30 fps, renderizado com Remotion e uma
mini-engine 3D própria em Canvas 2D (projeção perspectiva, painter's
algorithm, voxels e câmera orbital). A narração em PT-BR é gerada com
ElevenLabs (`eleven_multilingual_v2`) e sincronizada por cena.

## Saída

- `out/rei-da-impressora-com-audio.mp4` — vídeo final com narração.
- `out/still-*.png` — frames de validação (cena principal, caos, Hexarcs).
- `public/audio/cena1.mp3` … `cena6.mp3` — narração de cada cena.
- `src/data/audios-meta.json` — durações medidas com `ffprobe`, início de
  cada cena e duração total.

## Estrutura

```
scripts/generate-audio.mjs   gera os MP3, mede com ffprobe e escreve o meta
public/audio/                narração (staticFile no Remotion)
public/brand/hexarcs.png     assinatura final (últimos 60 frames)
src/Root.tsx                 composição ReiDaImpressora (duração dinâmica)
src/ReiDaImpressora.tsx      Series com 6 cenas + outro de 2 s
src/components/VoxelStage    canvas do motor 3D
src/components/CaptionLayer  títulos, CTA e medidor de confiança
src/components/HexarcsOutro  encerramento de marca (60 frames)
src/engine/render.ts         projeção, faces, luz, partículas, billboards
src/engine/scenes.ts         as 6 cenas animadas
src/engine/kit.ts            rei, trono, impressora, vila, moeda etc.
src/data/audios-meta.json    fonte das durações
```

## Cenas e narração

| Cena | Áudio | Duração medida | Frames (30 fps) |
| --- | --- | --- | --- |
| 1 — O Trono / lanche encolhendo | `cena1.mp3` | 5,851 s | 188 |
| 2 — Impressora / dinheiro do nada | `cena2.mp3` | 14,864 s | 458 |
| 3 — Círculo fechado | `cena3.mp3` | 13,322 s | 412 |
| 4 — Regra, autonomia e dignidade | `cena4.mp3` | 14,472 s | 447 |
| 5 — Chamada para ação | `cena5.mp3` | 7,758 s | 245 |
| 6 — Caos no reinado | `cena6.mp3` | 10,632 s | 331 |
| Hexarcs | silêncio | 2,000 s | 60 |
| **Total** | | **71,367 s** | **2141** |

Cada cena usa `Math.ceil(segundos × 30) + 12` frames (12 frames de respiro
depois do fim do áudio). O total da composição é a soma exata das 6 cenas
mais os 60 frames da Hexarcs.

## Comandos

```bash
npm install                 # dependências do Remotion + SDK ElevenLabs
npm run audio               # gera/atualiza os MP3 e o audios-meta.json
npm run typecheck           # TypeScript
npm run render              # renderiza out/rei-da-impressora-com-audio.mp4
```

Para regerar todas as narrações:

```bash
node scripts/generate-audio.mjs --force
```

O script lê `ELEVENLABS_API_KEY` e `ELEVENLABS_VOICE_ID` do ambiente ou do
`.env`. Como o `.env` deste projeto só tinha a API key, foi usada a voz
George (`JBFqnCBsd6RMkjVDRZzb`) como padrão — a mesma voz do teste
`tts.mjs`. Para outra voz, basta definir `ELEVENLABS_VOICE_ID`.

## Validação

```bash
npx remotion still src/index.ts ReiDaImpressora out/still-cena1.png --frame=70
npx remotion still src/index.ts ReiDaImpressora out/still-cena6.png --frame=1920
npx remotion still src/index.ts ReiDaImpressora out/still-outro.png --frame=2115
```

O projeto Python original em `rei-da-impressora/` foi mantido intacto
(apenas sua paleta de texturas e o logo da marca foram reaproveitados).
