# Portfólio — Julio Cesar

Desenvolvedor Full Stack (Node.js), criador do [FixFlow](https://fixflow.app.br).

Site: **[juliocesarvianaportifolio.me](https://juliocesarvianaportifolio.me)**

Site estático em HTML, CSS e JavaScript puro, sem framework e sem etapa de build,
publicado pelo GitHub Pages com domínio próprio (`CNAME`).

## Estrutura

```
index.html            HTML com nome, cargo, resumo e contatos já escritos (funciona sem JS)
css/style.css         estilos mobile-first, temas claro e escuro
js/data.js            todo o conteúdo: perfil, skills, projetos, estudos, experiência...
js/script.js          monta as seções a partir do data.js; menu, modal, scroll
js/theme.js           botão de tema (o tema salvo é aplicado por um script inline no <head>)
js/fx-config.js       intensidade de TODOS os efeitos (partículas, velocidades, cores...)
js/fx/main.js         entrada dos efeitos: preloader, Lenis, GSAP, cursor, cena
js/fx/scene.js        ponte da cena WebGL: canvas fixo + medidas para o worker
js/fx/scene-worker.js cena WebGL (Three.js) num OffscreenCanvas, fora da thread principal
js/fx/css-anim.js     versão leve das animações (celular/aparelho fraco), sem GSAP
js/fx/*.js            títulos em letras, cards, cursor/magnetismo, esfera de tecnologias
vendor/three/         three.js 0.186.1 + passes de bloom (ver vendor/three/README.md)
assets/fonts/         Inter (woff2, licença OFL)
assets/images/        imagens em WebP, og-image.jpg, favicon
.nojekyll             o Pages serve os arquivos como estão
CNAME                 domínio do GitHub Pages; não remover
```

## Editar o conteúdo

Quase tudo fica em `js/data.js`. Os textos entram na página via `textContent`,
então HTML dentro das strings aparece como texto.

**Projetos** (`projects`):

| Campo | Uso |
| --- | --- |
| `featured` | `true` = card grande em destaque (use em um projeto só) |
| `status` | selo do card, por exemplo `"Em produção"`; vazio = sem selo |
| `year`, `role` | metadados; vazios são omitidos |
| `highlights` | lista de pontos principais |
| `image` | `{ src, width, height }`; `null` = card compacto sem imagem |
| `github` | vazio = o botão de GitHub some |
| `privateCode` | `true` = mostra "Código privado" no lugar do GitHub |
| `demo`, `demoLabel`, `demoNote` | link da demo, texto do botão e aviso curto |

**Estudos** (`studies`): lista simples com título, descrição, GitHub e demo opcional.

**Skills** (`skillGroups`): grupos com título e itens; o primeiro grupo aparece em destaque.

**Currículo**: `profile.resume` vazio esconde o botão. Para mostrar, coloque o PDF em
`assets/` e preencha o caminho.

Nome, cargo, resumo, disponibilidade e contatos também estão escritos no `index.html`
(para quem navega sem JavaScript e para buscadores). Quando mudar esses campos no
`data.js`, atualize o HTML, a `meta description`, o JSON-LD e a `og-image.jpg`.

### Imagens

Os arquivos originais (fotos, capturas) ficam em `originais/`, que está no
`.gitignore` e não vai para o site. Em `assets/images/` entram só as versões tratadas,
em WebP:

- `julio-cesar-retrato-480.webp` e `julio-cesar-retrato-800.webp`: retrato com o fundo
  removido. A moldura e o fundo vêm do CSS (`.hero__photo`): neutro no tema claro, dourado no escuro.
- `favicon.svg`: emblema do husky em facetas, desenho original. É o ícone da aba e a marca
  do menu; `apple-touch-icon.png` e `og-image.jpg` usam a mesma arte.
- `fixflow-painel.webp`: recorte do painel da landing do FixFlow (dados fictícios).

Para trocar uma imagem de projeto, atualize `image` no `data.js` com `src`, `width` e
`height` reais; `alt` e `caption` são opcionais.

## Rodar localmente

Qualquer servidor estático serve. Por exemplo:

```sh
python -m http.server 5500
# ou
npx serve .
```

Abra `http://localhost:5500`. Abrir o `index.html` direto pelo arquivo (`file://`)
não carrega a cena 3D, porque módulos ES exigem HTTP.

## Efeitos visuais

Bibliotecas: Three.js (vendorizado em `vendor/three/`), GSAP + ScrollTrigger e Lenis
(ES modules via jsDelivr, declarados no import map do `index.html`, versões fixas).
Não há build.

| Efeito | Onde |
| --- | --- |
| Cena WebGL em tela cheia atrás do site: partículas em profundidade, câmera que avança com o scroll e muda de "clima" por seção | `js/fx/scene-worker.js` |
| Objeto do hero com shader próprio (ruído simplex, fresnel, iluminação), atrás do retrato, reagindo a mouse e scroll | `js/fx/scene-worker.js` |
| Bloom leve (só desktop) | `vendor/three/addons/` |
| Títulos entrando letra a letra em 3D | `js/fx/main.js` (GSAP) / `js/fx/css-anim.js` |
| Experiência e linha do tempo surgindo do fundo em perspectiva | idem |
| Cards de projeto com tilt, parallax de camadas e brilho | `js/fx/cards.js` + CSS |
| Esfera 3D de tecnologias, arrastável | `js/fx/skills-sphere.js` |
| Cursor personalizado e botões magnéticos (só mouse) | `js/fx/cursor.js` |
| Preloader 3D (CSS), uma vez por sessão, no máximo 2 s | `index.html` + `js/fx/main.js` |
| Scroll suave (Lenis, só com mouse) | `js/fx/main.js` |

### Ajustar a intensidade

Tudo fica em `js/fx-config.js`, com comentário em cada campo. Os mais usados:

- `particles.count` (high/low), `particles.size`, `particles.twinkle`: densidade e brilho do fundo.
- `climates`: o clima de cada seção (densidade, velocidade, cor, neblina, bloom).
- `heroObject.distortion`, `noiseSpeed`, `sizeFactor`, `rimStrength`: forma e brilho do objeto.
- `bloom.strength` / `bloom.threshold` (e `bloom.enabled: false` desliga).
- `colors.dark` / `colors.light`: cores da cena em cada tema.
- `titles`, `depth`, `cards`, `sphere`, `cursor`, `magnetic`, `scroll`, `preloader`.

Para ver uma versão específica, use na URL: `?fx=high`, `?fx=low` ou `?fx=static`.

### Versões automáticas e fallbacks

- **high** (desktop com mouse): tudo, inclusive bloom, Lenis, cursor e magnetismo.
- **low** (toque, tela < 768 px ou aparelho fraco: < 4 GB de memória, < 4 núcleos,
  Save-Data ou 2G): menos partículas, objeto mais simples, sem pós-processamento,
  `devicePixelRatio` até 1,5. As animações de entrada são feitas em CSS
  (`js/fx/css-anim.js`) e o GSAP nem é baixado.
- **Sem WebGL / sem `OffscreenCanvas`** (Safari < 17) ou se o contexto cair: fica a rede
  estática em SVG no hero (CSS), e o resto dos efeitos continua.
- **`prefers-reduced-motion`** (no Windows, "Efeitos de animação" desligado): nada se move
  e não há preloader; a esfera fica parada, mas dá para arrastar.
- A cena roda num Web Worker: a thread principal fica livre, o render pausa com a aba
  oculta e o `devicePixelRatio` é limitado a 2.
- Se o CDN do GSAP/Lenis cair, o site funciona normalmente, só sem scroll suave e sem as
  animações de entrada no desktop.

### Testar

1. `npx serve .` (ou `python -m http.server 5500`) e abra o endereço.
2. Desktop: role a página inteira (clima muda por seção), passe o mouse no objeto do hero,
   nos cards e nos botões, arraste a esfera em Habilidades, troque o tema.
3. Celular: DevTools > modo dispositivo (360 px) ou `?fx=low`.
4. Sem efeitos: ative "Emular prefers-reduced-motion" no DevTools (Rendering) ou `?fx=static`.
5. `document.documentElement.dataset.fxFps` mostra os quadros por segundo da cena.

## Acessibilidade e desempenho

- Link "Pular para o conteúdo", `:focus-visible`, contraste AA nos dois temas.
- Menu em pílula flutuante: embaixo no celular (ícones, com "Mais" para as demais
  seções), no topo a partir de 1024 px. O destaque desliza até a seção visível, e a
  área segura do iPhone é respeitada.
- Menu e modal com focus trap, `inert` no resto da página, Escape e retorno de foco.
- Alvos de toque de 44 px ou mais; sem scroll horizontal de 360 a 1536 px.
- Imagens WebP com `width`/`height` e `loading="lazy"` fora do hero; fonte com preload.

## Deploy

O GitHub Pages publica a branch `main` direto, sem build. Não apague o `CNAME`.

## Licenças de terceiros

- three.js e passes de pós-processamento: MIT (`vendor/three/LICENSE`)
- GSAP (licença padrão GreenSock, gratuita) e Lenis (MIT), servidos pelo jsDelivr
- Inter: SIL Open Font License 1.1 (`assets/fonts/LICENSE-Inter.txt`)
