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
js/hero-3d.js         ponte da cena 3D: cria o canvas e conversa com o worker
js/hero-3d-worker.js  cena 3D (Three.js) desenhada num OffscreenCanvas, fora da thread principal
vendor/three/         three.js 0.186.1 minificado (ver vendor/three/README.md)
assets/fonts/         Inter (woff2, licença OFL)
assets/images/        imagens em WebP, og-image.png, favicon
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
`data.js`, atualize o HTML, a `meta description`, o JSON-LD e a `og-image.png`.

### Imagens

Os arquivos originais (fotos, capturas) ficam em `originais/`, que está no
`.gitignore` e não vai para o site. Em `assets/images/` entram só as versões tratadas,
em WebP:

- `julio-cesar-480.webp` e `julio-cesar-800.webp`: retrato com o fundo removido e a base
  esfumada no próprio canal alfa (sem moldura no CSS).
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

## Cena 3D

- Uma rede de nós procedural atrás da foto (sem modelo externo). Ela reage ao mouse e ao
  scroll e usa as cores do CSS (`--primary`, `--accent`), então acompanha o tema.
- O `js/hero-3d.js` é importado com `import()` só depois do `load`, quando o navegador
  fica ocioso. Ele transfere o canvas para um `OffscreenCanvas` e entrega o desenho a um
  Web Worker (`js/hero-3d-worker.js`), que carrega o three.js de `vendor/three/`. A
  biblioteca, o contexto WebGL e o render ficam fora da thread principal, e a cena não
  pesa no Total Blocking Time.
- O render pausa com o hero fora da tela ou a aba oculta, e o `devicePixelRatio` é
  limitado a 2.
- A versão estática é a mesma rede, em SVG no `index.html` (gerada com o mesmo algoritmo
  e a mesma semente). Ela fica quando não há WebGL ou `OffscreenCanvas` (Safari < 17),
  com `prefers-reduced-motion` (no Windows, "Efeitos de animação" desligado), em
  aparelhos fracos (menos de 4 GB de memória, menos de 4 núcleos, Save-Data ou 2G) ou se
  o contexto WebGL cair.
- O tilt 3D dos cards é CSS puro (`--tilt-x`/`--tilt-y`) e só liga com mouse
  (`(hover: hover) and (pointer: fine)`).

## Acessibilidade e desempenho

- Link "Pular para o conteúdo", `:focus-visible`, contraste AA nos dois temas.
- Menu e modal com focus trap, `inert` no resto da página, Escape e retorno de foco.
- Alvos de toque de 44 px ou mais; sem scroll horizontal de 360 a 1536 px.
- Imagens WebP com `width`/`height` e `loading="lazy"` fora do hero; fonte com preload.

## Deploy

O GitHub Pages publica a branch `main` direto, sem build. Não apague o `CNAME`.

## Licenças de terceiros

- three.js: MIT (`vendor/three/LICENSE`)
- Inter: SIL Open Font License 1.1 (`assets/fonts/LICENSE-Inter.txt`)
