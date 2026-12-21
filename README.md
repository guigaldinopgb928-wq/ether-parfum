# ÉTHER — Extrait de Parfum Nº 01

Recriação da experiência de perfumaria apresentada por Gustavo Campelo no [vídeo](https://www.youtube.com/watch?v=Ubj15qFKo4g&t=302s). A referência é a [demonstração publicada pelo autor](https://lucky-mediumpurple-porcupine-50.hostingersite.com/). A interface foi mantida em inglês, como no vídeo.

## Como abrir

Extraia o ZIP inteiro. Dentro de `dist`, abra `index.html` no navegador. O site usa caminhos relativos, fontes locais e JavaScript clássico. Não é necessário instalar Node, iniciar um servidor ou conectar-se à internet.

A rolagem percorre a história nos dois sentidos. Use os seis pontos laterais ou o indicador de capítulo para ir direto a uma cena. No celular, há um menu no alto à direita. Em **The Object**, arraste o frasco na horizontal para girá-lo. **The Fragrance** abre o produto, onde você pode acionar **Discover the spray**, consultar os detalhes e adicionar unidades à sacola. O som começa desligado.

## Onde editar

| Arquivo | Conteúdo |
| --- | --- |
| `dist/index.html` | Títulos, textos em inglês, descrição da fragrância e estrutura das seções. |
| `dist/style.css` | Cores, fontes, espaçamento, painéis e regras para celulares. |
| `dist/js/boutique.js` | Preço unitário, moeda, quantidades, armazenamento da sacola e som sintetizado. |
| `dist/js/story.js` | Capítulos, rolagem, movimentos, interação com o frasco e carregamento. |
| `dist/engine/ether-3d.js` | Desenho da marca, frasco, partículas, ingredientes, iluminação e shaders. |
| `dist/engine/three-core.js` | Bibliotecas gráficas utilizadas pelo motor. |
| `dist/stills` | Imagens de reserva em paisagem e retrato e foto da sacola. |
| `dist/fonts` e `dist/licenses` | Fontes locais e avisos de componentes de terceiros. |

Os quatro valores de `data-cue` no HTML são início e fim da entrada, seguidos do início e fim da saída. Os números representam frações da rolagem total. A lista `chapters` de `story.js` define o título, o início e o ponto para onde cada atalho leva. Para ajustar o preço, altere `unitPrice` e `currency` em `boutique.js`; o cartão, a sacola e o subtotal são atualizados juntos.

## Recursos e limites

A animação usa WebGL 2. Em aparelhos sem suporte, aparecem as imagens locais correspondentes a cada cena. Nessa versão ficam ocultos o giro e o borrifador. Para inspecionar a alternativa estática, abra a página com `?stills` no fim do endereço. A experiência respeita a preferência de redução de movimento do sistema.

### Celulares e desempenho

A câmera e a interface acompanham a área visível da tela. O comprimento da história continua estável quando as barras do navegador aparecem. Em retrato, a ficha do produto pode rolar dentro do próprio painel. Em paisagem, o frasco e as informações aparecem lado a lado.

O motor prepara os materiais durante a abertura e ajusta o tamanho do quadro conforme o tempo de renderização. Mantém todos os efeitos, a geometria e as texturas, com as mesmas 56 mil partículas da composição compacta e 196 mil da versão completa. As rotinas de iluminação e reflexo deixam de executar cálculos quando sua contribuição visual é zero.

Para conferir os arquivos do projeto com Node.js, execute `node tests/validate.cjs` na pasta do projeto. A verificação funciona sem instalar pacotes.

O produto em exibição tem 100 ml e custa €280. A sacola armazena apenas a quantidade no navegador, quando o armazenamento local está disponível. O site é uma demonstração sem cadastro, pagamento, envio de pedidos ou integração de entrega. Os painéis de contato e Instagram são informativos, como na referência.

## Estrutura e origem

O HTML e os controladores de navegação, som e sacola foram reconstruídos para edição direta. O motor WebGL e os estilos foram adaptados dos arquivos públicos da demonstração. As fontes, os contornos da marca e as imagens de reserva vieram da mesma referência. Este pacote não contém o repositório de desenvolvimento original do autor.

Para hospedar em um servidor estático, envie o conteúdo de `dist`, conservando as pastas. A pasta de licenças reúne os avisos de Three.js, Cormorant Garamond e Manrope. Esses avisos se referem aos componentes indicados. Para reutilização pública ou comercial, confira as permissões da marca e dos demais materiais com o autor.
