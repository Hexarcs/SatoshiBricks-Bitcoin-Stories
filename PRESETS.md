# PRESETS — SatoshiBricks (Bitcoin Stories)

Este arquivo existe para que um agente escolha cenas sem ler o motor.
Leia apenas este catálogo + `TEMPLATE.md` + a config do vídeo.

## Presets do motor

Definidos em `src/engine/scenes.ts` e resolvidos pelo registry do motor.

| Chave | Mostra | Ideal para narração sobre |
|---|---|---|
| `trono` | Rei, trono, impressora, lanche encolhendo | abertura, “quem manda no seu dinheiro”, inflação do dia a dia |
| `inflacao` | Impressora imprimindo dinheiro, preços subindo, salário encolhendo | monopólio da moeda, dinheiro do nada, perda de poder de compra |
| `circulo` | Vila, casas, troca de pão/maçã/ferramenta, anel Bitcoin | comunidade, troca direta, círculo fechado, resistência |
| `dignidade` | Roda de pessoas, monumento Bitcoin, coroa deixada de lado | autonomia, regra clara, dignidade, rede fechada |
| `cta` | Moeda central, celular, botões de salvar/enviar | chamada para ação, salvar/compartilhar |
| `caos` | Castelo desabando, impressora em glitch, preços voando, confiança 0% | colapso, manipulação, preços fora de controle |

Aliases antigos (`cena1`…`cena6`) continuam funcionando.

## Presets do lojista

Definidos em `src/videos/lojista-sem-split-payment/scenes.ts`, com
objetos em `props.ts`.

| Chave | Mostra | Ideal para narração sobre |
|---|---|---|
| `caixaTravado` | Lojista, baú com cadeado/correntes, vendas retidas | dinheiro preso, saldo bloqueado, caixa travado |
| `splitPicotando` | Máquina de split, fatias voando para TAXA/RETENÇÃO/BLOQUEIO | split payment, intermediários, retenções, capital de giro |
| `pagamentoDireto` | Cliente → ₿ → lojista, caminho limpo, “caiu na conta” | pagamento direto, sem atravessador, saldo livre |
| `contadorClareza` | Lojista, contador de óculos, livro-caixa, calculadora | registros, contador, imposto certo, clareza |
| `elisaoSonegacao` | Lado verde (livro organizado) × lado vermelho (cortina/esconderijo) | elisão legal vs. sonegação, planejamento vs. risco |
| `ctaLoja` | Balcão de madeira, notebook com loja, ₿, “50 produtos”/“7 dias” | CTA de loja online em Bitcoin, teste grátis |

## Biblioteca de objetos do lojista

De `src/videos/lojista-sem-split-payment/props.ts`:

| Função | O que cria |
|---|---|
| `woodRoom(boxes)` | piso de madeira + parede com prateleiras, produtos, placa ₿ e luminárias |
| `merchant(opts)` | lojista voxel (avental, boné, telefone opcional) |
| `accountant()` | contador de óculos, gravata e caneta |
| `customer()` | cliente com telefone |
| `chestLocked(t)` | baú com faixas douradas, cadeado e correntes animadas |
| `splitMachine(t)` | máquina de split com funil, lâmina, tela e luzes |
| `booth(accent)` | estação de destino (TAXA/RETENÇÃO/BLOQUEIO) |
| `ledgerDesk()` | mesa com livro-caixa, calculadora, pastas e carimbo |
| `storeCounter()` | balcão com vitrine, notebook, registradora e celular/QR |
| `revenueBlock(color, scale)` | bloco de receita (nota/bloco verde) |

## Presets do Elisão

Definidos em `src/videos/elisao-vs-sonegacao/scenes.ts`, com objetos em
`props.ts` (cópia dos objetos do lojista + agente, baú aberto, tanque,
fachada, barricada, café e planta).

| Chave | Mostra | Ideal para narração sobre |
|---|---|---|
| `elisaoConfusao` | Lojista entre mesa organizada e cortina com blocos escondidos, `≠` | confusão elisão × sonegação, tese do vídeo |
| `elisaoContador` | Lojista + contador, blocos alinhados, livro-caixa e ₿ | contabilidade legal, imposto devido, planejamento |
| `sonegacaoBau` | Lojista escondendo blocos às pressas em baú aberto | omitir operação, passivo, bloqueio, risco |
| `agenteZzz` | Agente entrando, dormindo no balcão com Zzz animados | fiscalização, “Zzz não resolve”, a engrenagem continua |
| `reforcoTanque` | Rua, fachada da loja, agentes e tanque em blocos avançando | escalada de força, reforços, cerco, desproporção |
| `cabecaFria` | Balcão organizado, café, planta, ₿, lojista tranquilo | rotina com registro claro, contador e Bitcoin direto |

## Objetos do Elisão

De `src/videos/elisao-vs-sonegacao/props.ts`:

| Função | O que cria |
|---|---|
| `agent(opts)` | agente de uniforme azul, boné, crachá e prancheta; `eyesClosed` para dormir |
| `openChest()` | baú aberto com tampa de pé e interior escuro |
| `tank(t)` | tanque estilizado em blocos: esteiras animadas, torre e canhão (sem disparo) |
| `shopFacade()` | fachada de madeira com porta, vitrines e placa ₿ |
| `barricade()` | barreira listrada laranja/branco |
| `doorFrame()` | moldura de porta com placa “LOJA” |
| `coffeeCup()` | xícara de café |
| `plant()` | vaso com planta voxel |

## Contrato de uma cena

Cada builder recebe `(frame, duration)` e devolve um `SceneSpec`:

```ts
{
  sky: {top, mid, bottom, stars?, clouds?, sun?},
  camera: {angle, elevation, distance, target, fov?, roll?, shake?},
  boxes: Box[],              // voxels: centro, tamanho, cor
  billboards?: Billboard[],  // moedas, placas, textos e linhas 2D
  particles?: ParticleKind[],
  vignette?: number
}
```

- `Box`: `x,y,z` = centro; `sx,sy,sz` = tamanho; `faces?`, `underlay?`,
  `alpha?`, `noOutline?`. **Não há rotação** — composições são feitas com
  blocos alinhados.
- Billboards são desenhados depois dos voxels. Use com moderação para
  não cobrir rostos: `coin`, `tag`, `text`, `line`.
- Câmera orbital: `angle` gira em torno de Y, `elevation` sobe/desce,
  `distance` aproxima, `target` aponta. `shake` e `roll` para caos.
- Partículas: `dust`, `paper`, `ember`, `rain`, `confetti`, `leaf`.

## Receita para uma cena nova

1. Copie um vídeo com `node scripts/new-video.mjs <slug> --from=<origem>`.
2. Em `src/videos/<slug>/scenes.ts`, escreva um builder usando
   `box`, `place` e os objetos de `props.ts`/`kit.ts`.
3. Exporte no mapa `algumaCoisaBuilders`.
4. No `video.config.json`, use `"builder": "minhaChave"`.
5. Registre o mapa em `src/videos/index.ts` como `builders`.
6. Valide: `node scripts/validate-video.mjs <slug>`.

## Convenções visuais

- Vertical 1080×1920, 30 fps, texto na safe zone superior.
- Madeira escura: `#26160d`, `#3b2314`, `#4b2b17`, `#6b3f22`.
- Bitcoin: laranja `#f7931a`, destaque `#ffb340`.
- Verde de conformidade: `#7ed957`.
- Vermelho de risco: `#d63b32` / `#8f1f1f`.
- Símbolo ₿: `bitcoinGlyph` (blocos) ou billboard `coin`.
- Encerramento: `BrandOutro` com logo/tagline/frames da config.
- Não usar Three.js: o motor é Canvas 2D próprio.

## Stills de referência

- Rei: `out/validation-cena-principal.png`, `out/validation-caos.png`,
  `out/validation-hexarcs.png`.
- Lojista: `out/lojista-sem-split-payment/validation/caixa-travado.png`,
  `.../pagamento-bitcoin.png`, `.../hexarcs.png`.
- Elisão: `out/elisao-vs-sonegacao/validation/zzz.png`,
  `.../tanque.png`, `.../hexarcs.png`.
