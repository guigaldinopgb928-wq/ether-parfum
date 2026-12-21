# ÉTHER — Extrait de Parfum Nº 01

**[Abrir o site ao vivo](https://ether-parfum.vercel.app/)** · [Explorar o código](dist/js/) · [Ver os testes](tests/validate.cjs)

Uma gota de âmbar se transforma em um frasco de perfume conforme a página rola. Esta recriação da [experiência apresentada por Gustavo Campelo](https://www.youtube.com/watch?v=Ubj15qFKo4g&t=374s) explora animação 3D, interação por toque e desempenho em telas pequenas.

[![Cena de abertura do ÉTHER com uma gota de âmbar sobre o logotipo](dist/stills/hero.webp)](https://ether-parfum.vercel.app/)

## Como explorar

1. Role a página nos dois sentidos ou use os pontos laterais para navegar pelos seis capítulos.
2. Em **The Object**, arraste o frasco para os lados para girá-lo. No celular, gire também a tela para conferir como a cena se adapta.
3. Em **The Fragrance**, experimente **Discover the spray**, abra as notas da fragrância e altere a quantidade na sacola.

A interface está em inglês e o som começa desligado. A sacola é uma simulação local. A demonstração não processa pagamentos nem envia pedidos.

## Contribuições desta versão

| Desafio | Implementação |
| --- | --- |
| Sincronizar o movimento com a rolagem | O [controlador de cenas](dist/js/story.js) usa a posição na página para coordenar o frasco, os textos e as dez transições. A animação pode avançar ou retroceder. |
| Manter o enquadramento no celular | A câmera acompanha a área visível sem alterar a duração da história quando a barra do navegador se move. A troca de orientação preserva o capítulo atual. |
| Reduzir travamentos no 3D | O [motor WebGL](dist/engine/ether-3d.js) prepara os shaders durante a abertura e ajusta a resolução conforme o tempo de cada quadro. As texturas, a geometria e as partículas de cada perfil são preservadas. |
| Manter a navegação se o 3D falhar | Imagens locais em retrato e paisagem substituem a cena se o navegador perder o contexto WebGL. Quando o contexto volta, a página tenta retomar a renderização. |
| Integrar som e sacola | O [módulo da loja](dist/js/boutique.js) sintetiza áudio com a Web Audio API e sincroniza a quantidade entre abas com `localStorage`, quando disponível. |

**Tecnologias** · JavaScript, Three.js, WebGL 2, GLSL, HTML e CSS.

## Executar e testar

Clone o repositório ou baixe e extraia o ZIP. Abra [`dist/index.html`](dist/index.html) no navegador. Os scripts, as imagens e as fontes são locais. Não há etapa de compilação nem dependências para instalar.

Para testar o caminho alternativo em aparelhos sem WebGL 2, abra a [versão com imagens estáticas](https://ether-parfum.vercel.app/?stills). Nela, o giro do frasco e o borrifador ficam ocultos. A experiência também respeita a preferência de redução de movimento do sistema.

Com Node.js, rode a verificação na raiz do repositório.

```sh
node tests/validate.cjs
```

O teste confere os seis capítulos, a ordem das transições, a sintaxe dos quatro scripts e os arquivos de dez fontes e 19 imagens.

<details>
<summary>Guia de edição e publicação</summary>

- [`dist/index.html`](dist/index.html) contém o conteúdo e a estrutura. Os quatro valores de `data-cue` marcam o início e o fim da entrada e da saída de cada elemento.
- [`dist/style.css`](dist/style.css) define a tipografia, os espaçamentos, os painéis e as regras de layout responsivo.
- [`dist/js/story.js`](dist/js/story.js) define os capítulos e os destinos dos atalhos na lista `chapters`.
- [`dist/js/boutique.js`](dist/js/boutique.js) concentra o preço e a moeda em `unitPrice` e `currency`.
- [`dist/engine/`](dist/engine/) reúne o motor de renderização e o núcleo do Three.js.
- Para hospedagem estática, publique o conteúdo de [`dist/`](dist/) mantendo a estrutura de pastas.

</details>

## Origem e créditos

A direção visual segue a [demonstração de Gustavo Campelo](https://lucky-mediumpurple-porcupine-50.hostingersite.com/). O HTML e os controladores de navegação, som e sacola foram reconstruídos nesta versão. O motor WebGL e os estilos foram adaptados dos arquivos públicos da demonstração, que também forneceu as fontes, os contornos da marca e as imagens de reserva.

Os [avisos de licença](dist/licenses/) cobrem Three.js, Cormorant Garamond e Manrope. Para reutilizar a marca ou os demais materiais da referência, consulte o autor sobre as permissões aplicáveis.
