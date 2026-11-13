# three.js 0.186.1 (vendorizado)

Arquivos copiados do pacote oficial `three@0.186.1` (npm, licença MIT, ver `LICENSE`).
O pacote não traz mais build minificado, então os dois arquivos ESM foram só
minificados, sem bundling, sem tree-shaking e sem mudar o código:

```sh
npm pack three@0.186.1 && tar -xzf three-0.186.1.tgz
npx esbuild@0.25.10 package/build/three.core.js   --minify --format=esm --legal-comments=inline --outfile=three.core.min.js
npx esbuild@0.25.10 package/build/three.module.js --minify --format=esm --legal-comments=inline --outfile=three.module.min.js
# three.module.min.js importa "./three.core.js"; aponte para o arquivo minificado:
sed -i 's#"\./three\.core\.js"#"./three.core.min.js"#g' three.module.min.js
```

O site não tem etapa de build. O `js/script.js` carrega o `js/hero-3d.js` com
`import()` depois do evento `load`. Esse módulo cria um Web Worker
(`js/hero-3d-worker.js`), que importa `../vendor/three/three.module.min.js` por
caminho relativo e desenha num `OffscreenCanvas`, fora da thread principal.
Import maps não valem dentro de workers, por isso o caminho é relativo e não
`"three"`.
