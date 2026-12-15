# CLAUDE.md — Numdex (nome provisório)

Calculadora de desktop para Windows com visual de enciclopédia portátil retrô (estilo Pokédex da 1ª geração): uma "concha" vermelha que **abre como um livro**, com tela LCD verde, lente azul e LEDs.

## Objetivo do projeto
- Projeto de **portfólio** (GitHub) e de prática de **desenvolvimento com IA** (Claude Code).
- O diferencial é o **visual e as animações**. Priorize o acabamento da interface em vez de recursos extras.
- Prazo curto: siga a ordem de desenvolvimento abaixo e entregue um MVP antes dos bônus.

## Sobre o desenvolvedor
- Experiência sólida em **Python**; nível **básico** em HTML/CSS/JS.
- Ao escrever JS/CSS: explique brevemente o "porquê" de técnicas menos óbvias (transform 3D, máquina de estados, variáveis CSS).
- Prefira código simples e legível a soluções "espertas". Sem frameworks de front-end (nada de React/Vue).
- Antes de mudanças grandes (nova dependência, reestruturação de pastas), pergunte primeiro.

## Stack
| Camada | Tecnologia |
|---|---|
| Interface | HTML + CSS puro + JavaScript (ES modules) |
| Matemática | **math.js** configurado com `number: 'Fraction'` (frações exatas) |
| Casca desktop | **pywebview `>=6.1`** (Python): janela `frameless`, `on_top`, `transparent`, `easy_drag=False` |
| Empacotamento | **PyInstaller** (`--onefile --noconsole`) → `.exe` |
| Persistência | `localStorage` (configurações, histórico, última conta) |
| Atalho global | Win32 `RegisterHotKey` via `ctypes` (sem dependência pip, sem hook de teclado) |
| Plataforma alvo | **Windows** (+ demo web no GitHub Pages) |

## Decisões já tomadas
- **Nunca usar `eval()`** para calcular. Toda expressão passa pelo math.js.
- **Frações exatas**: `1/3 + 1/6` deve resultar em `1/2`. Exibir frações simples com caracteres (½, ¾) quando possível.
  - **v2 (decidido em 2026-12-14):** o resultado pode ser mostrado em **fração ou decimal**, escolhido por um botão **DEC/FRAC** (`.botao-exibicao`) no `.lcd-status` da calculadora, ou pela tecla `F`; o rótulo mostra o modo atual e fica apagado quando o resultado não tem fração. A última escolha fica salva (padrão na 1ª vez: decimal). O decimal usa **vírgula** e separador de milhar (`1.234,5`). Internamente o cálculo continua exato (fração), e `continuar` guarda a forma exata.
- **Estados controlados por atributo**: o JS só troca `data-modo` no elemento raiz; o CSS faz as animações.
  - Estados: `aberta` ⇄ `fechada` ⇄ `minimizada`.
- **Marca própria**: o visual é inspirado na Pokédex (cores, formato, abertura), mas **sem** nome, logo, Pokébola ou qualquer marca registrada da Nintendo/Pokémon. O repositório é público.
- Leitura do `localStorage` sempre dentro de `try/catch`, voltando aos valores padrão se falhar.
- **Só `web/js/janela.js` fala com o pywebview** (`window.pywebview.api`). No navegador, as mesmas funções viram no-ops, e assim o mesmo código serve ao `.exe` e à demo web.
- Durante qualquer transição, o elemento raiz recebe `data-animando="sim"` e a UI ignora cliques.
- Respeitar `prefers-reduced-motion` (movimentos viram fades curtos).

### Armadilhas do math.js e do CSS 3D (não remover)
- O bundle local do math.js **não** tem `math.all`: `math.create(math.all, {number:'Fraction'})` ignora a config. Usar `math.create()` e depois `.config({ number: 'Fraction' })` (ver `calculo.js`).
- `sqrt`, `sin`, `log` e `!` **não aceitam Fraction** (erro "Cannot implicitly convert"). Por isso `calculo.js` tem **duas instâncias** (`criarCalculadora`): Fraction para a aritmética (exata) e `number` para o modo SCI. `ehCientifica()` escolhe: letras, `π`, `√`, `!` ou `^` na expressão vão para a de `number` (resultado só em decimal, sem fração). `x²` e `1/x` (`²`, `⁻¹`) ficam na de Fraction: `(1/3)²` = 1/9 exato.
- **Nunca mandar `^` livre (xʸ) para a instância Fraction:** `9^9^9` montaria um número com centenas de milhões de dígitos e travaria o app (na de `number` dá `Infinity` na hora = ERRO).
- Graus/radianos: `sin/cos/tan/asin/acos/atan` da instância `number` são substituídos (via `import` com `override`, ANTES do bloqueio de `import`) por versões nossas que leem `anguloAtual` (definido dentro de `avaliar`, que é síncrono) e arredondam em 12 casas: `sin(30°)` daria 0,49999999999999994 e `cos(90°)` 6e-17. `tan(90°)` lança erro. Complex (`√−1`, `ln(−1)`), `Infinity` (`171!`) e `NaN` (`sin⁻¹(2)`) viram ERRO em `avaliar`.
- Em `calculo.js` o `evaluate` é guardado em `calcular` antes de `mat.import({evaluate: bloqueada...})`; sem isso o próprio cálculo quebra.
- Elementos em `translateZ(-1px)` **não recebem cliques** no Chromium. Por isso `.corpo` só recua durante a animação e volta a `transform: none` com a concha aberta e parada (`dex.css`).
- A concha aberta tem 660 px de largura; num navegador mais estreito (ex.: painel do VS Code) o painel esquerdo fica cortado. Testar em aba normal do navegador.

- **Movimento reduzido:** `movimento.js` põe `<html data-reduzir>` quando o sistema pede menos animação, e o CSS usa `html[data-reduzir] { ... }` (CSS aninhado) em vez de `@media`. No Windows, "Mostrar animações no Windows" desligado = tudo fica parado/em fade. Para ver as animações mesmo assim: `index.html?movimento=1` (salvo no localStorage; `?movimento=0` desfaz). Uma opção em `⚙` pode substituir isso no passo 6.

### Armadilhas da aba e do atalho (não remover)
- `create_window(min_size=(10, 10))`: o padrão do pywebview (200x100) impede a janela de encolher até o tamanho da aba (24x84).
- A aba (`aba.js`) mede a posição real da concha com `getBoundingClientRect()` + posição da janela, e usa `janela.geometria()`, que no navegador devolve a própria página: assim a mesma lógica roda na demo web.
- Elementos do palco: `.palco[data-livre]` tira a concha do layout normal (posição absoluta com `--px/--py`) enquanto a janela do SO é maior que a concha.
- `atalho.py`: `RegisterHotKey` e o laço `GetMessageW` precisam estar na MESMA thread; trocar o atalho é um pedido (`PostThreadMessageW`) para essa thread. Trocar por uma combinação ocupada mantém a antiga.
- `Ctrl+Alt+Espaço` pode estar ocupado por outro app (aconteceu no PC de desenvolvimento): o LCD de CFG mostra `ATALHO OCUPADO` e o clique na linha ATALHO alterna entre as opções.
- Para testar o app real por script: abrir com `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9444` e falar com a página via CDP (`/json`); `window.pywebview.api` fica disponível lá.
- Scripts `.ps1` estão bloqueados pela política de execução: usar `powershell -Command "..."`.
- **Animação de minimizar/restaurar (não remover):**
  - Em `@keyframes` com vários passos, a curva (`ease-in`…) é reaplicada a **cada trecho**: um passo intermediário faz o movimento desacelerar a zero e arrancar de novo (tranco). Por isso `aba.css` usa `translate`/`rotate`/`scale` separados, cada um com uma curva só, e as fases se **sobrepõem** (`min-vai`, `res-vem`) em vez de rodar em sequência (parar entre duas animações também parece travada).
  - Quando a janela do SO muda de origem/tamanho, o WebView2 leva 1–2 quadros para redesenhar e o quadro ANTIGO aparece na origem NOVA. Por isso: (a) a troca de coordenadas é feita em `janela.definirRetanguloAjustando`, que roda o ajuste no evento `resize` (antes do quadro ser pintado), e não depois de um polling; (b) `restaurar()` esconde a pílula antes de a janela crescer. Sobra ~1–2 quadros vazios (~35 ms) ao trocar concha⇄pílula: é a latência do WebView2, inerente à técnica do palco.
  - Medir de verdade: `requestAnimationFrame` (CDP) só enxerga a thread do JS e sempre dá 60 fps; os defeitos acima só apareceram capturando a **tela** (GDI `BitBlt` + contar pixels vermelhos por quadro). Para testar com o app já aberto, usar outra `PASTA_DADOS` e `PORTA_HTTP` (senão o WebView2 falha com `0x8007139F`).

### Armadilhas do pywebview (não remover)
- `webview.start(private_mode=False, storage_path=...)`: o padrão `private_mode=True` apaga o `localStorage`.
- `webview.start(http_port=<porta fixa>)`: com porta aleatória, a origem muda e o `localStorage` se perde.
- `easy_drag=False` + classe `pywebview-drag-region` nas três `.face` (placas vermelhas) do `index.html` + `webview.settings['DRAG_REGION_DIRECT_TARGET_ONLY'] = True` em `app.py`. Sem o `DIRECT_TARGET_ONLY`, o pywebview também arrasta quando o clique cai num botão/tela *dentro* da região (ele sobe a árvore do DOM). Enfeites (`.lente .leds .marca .respiros .ranhura`) têm `pointer-events: none` para não roubar o clique da placa. Testar arrasto com mouse real (`SetCursorPos`/`mouse_event`): os eventos sintéticos do CDP realimentam o `screenX` e dão um deslocamento errado.
- Na classe `Api`, guardar a janela em `self._janela` (com underline), porque atributos públicos são serializados pelo pywebview.
- A área útil (sem a barra de tarefas) vem de `SystemParametersInfoW(SPI_GETWORKAREA)`, e não de `webview.screens`.
- **`transparent=True` sozinho NÃO deixa a janela transparente** (aparece cinza). `app.py` aplica o truque do "vidro" do DWM (`BackColor` preto + `DwmExtendFrameIntoClientArea(-1)`) em `ativar_transparencia()`. Não trocar por `TransparencyKey`: ela deixa a janela inteira "invisível" para o mouse, e nenhum clique chega nem na concha (testado).
- Com o vidro, a **área transparente captura cliques** (não atravessam para o desktop). A janela do SO deve ter só o tamanho do que está desenhado, daí a técnica do palco.
- O pywebview cria a janela menor que o pedido (desconta uma moldura inexistente: 344×481 em vez de 360×520). `preparar_janela()` chama `resize` de novo na partida para corrigir.
- `resize(..., fix_point=FixPoint.NORTH | FixPoint.EAST)` funciona: a janela cresce para a esquerda com a borda direita parada. Se a concha estiver perto da borda esquerda da tela, não há espaço (x negativo): ao abrir, o JS deve primeiro deslocar a janela para a direita.
- **Ícones (dois, de propósito):** `icone-barra.ico` (traço grosso, legível em 16 px) é o da **janela/barra de tarefas**: `webview.start(icon=...)` funciona no Windows (a doc diz só GTK/QT). `icone.ico` (mais detalhado, bom de 32 px para cima) é o do **`.exe`/área de trabalho**, via `pyinstaller --icon`. Mesmo com o ícone da janela certo, a barra de tarefas mostrava o do Python, porque o Windows agrupa o botão pelo `python.exe`: `app.py` chama `SetCurrentProcessExplicitAppUserModelID` antes de criar a janela. Os `.ico` têm PNGs embutidos (16–256 px), recortados de imagens com fundo claro (rotina com `System.Drawing` via pythonnet, sem Pillow); `Icon.ToBitmap()` do .NET não decodifica esse formato (mostra ruído), mas o Windows sim.
- `.venv\Scripts\python.exe` é só um lançador: a janela fica num processo filho (relevante para scripts de teste que procuram a janela por PID).

### Técnica do "palco"
A janela do SO é um retângulo e não acompanha o CSS. Antes de cada animação grande (abrir, minimizar, restaurar), o Python **aumenta a janela** para caber o movimento inteiro (a área extra fica transparente). O CSS anima e, no `transitionend`, a janela encolhe para o tamanho do estado final.

## Especificação visual

### Paleta
| Uso | Cor |
|---|---|
| Vermelho principal | `#DC0A2D` |
| Vermelho sombra/borda | `#8B0A1A` |
| LCD fundo | `#9BBC0F` → `#8BAC0F` |
| LCD texto | `#0F380F` / `#306230` |
| Lente azul | radial `#7FD4FF` → `#1A6FD1` → `#0B3B7A` |
| Botões escuros | `#2B2B2B` |

- Fonte das telas: **VT323** (LCD) e **Press Start 2P** (rótulos pequenos).
- A VT323 desenha minúsculos `+ = × ÷ − ½ ¾ √ π`: a "fonte" `Simbolos` (`base.css`, via `unicode-range` + `local()`) usa o Segoe UI Bold do Windows só para esses caracteres. `--fonte-lcd` já a inclui.
- Estilo: ilustração "chapada" com contorno escuro (`--contorno`), espessura do plástico por `box-shadow` sem blur e friso moldado nas bordas (referência: Pokédex dos desenhos, mas com forma e detalhes próprios).
- Plástico com volume: gradientes + `box-shadow` (externa para peso, `inset` para brilho e relevo).
- LCD com scanlines (`repeating-linear-gradient`) e leve `text-shadow`.
- Botões afundam no `:active` (`translateY(2px)` + sombra menor).

### Fechada (estado inicial do app)
- Capa vermelha (frente) com **lente azul + LEDs** no topo e **telinha LCD** mostrando números e símbolos (`+ − × ÷ ½ ¾ √ π`) **flutuando** (spans com variáveis CSS `--x`, `--dur`, `--delay`, `--rot`).
- **Botão de abrir**: triângulo amarelo na borda livre da capa, apontando para a esquerda (direção em que ela gira). Dobradiça cilíndrica na **lateral esquerda**.
- **A telinha é "viva"** (passo 5): os símbolos ficam sempre à deriva, devagar. O **LED vermelho da moldura** é um `<button aria-label="Bagunçar números">` com estes gestos:
  - **Clique rápido** (soltar em menos de ~400 ms): **peteleco**. Cada símbolo é arremessado numa direção aleatória (e ganha um giro que balança e assenta), ricocheteia nas bordas (não nos outros símbolos), e o atrito o devolve ao ritmo calmo em ~2–3 s. Sem troca de animação, então sem salto nem travadinha.
  - **Clicar e segurar**: os símbolos **param de flutuar e vibram**, com a vibração e o brilho do LED crescendo. **Após 3 s segurando, explodem**: voam para fora da tela e somem. Em seguida entram **números novos** (sorteados), que voltam a flutuar.
  - **Soltar antes dos 3 s** cancela: a vibração para e eles retomam a flutuação.
  - Tudo funciona só na capa fechada. Ao abrir, a animação pausa (a telinha some junto com a capa).
  - **Flutuação** = física em JS (`flutuantes.js`, a cada quadro): cada símbolo sorteia um destino em qualquer ponto da telinha, curva até ele e sorteia outro (viaja pela telinha toda); ricocheteia nas bordas da telinha. **Os símbolos atravessam uns aos outros** (sem colisão entre eles; decisão do usuário). O JS só escreve `--cx --cy --rot` por símbolo; o `transform` é montado em `telas.css` e todos os estados (vibrar, explodir, entrar) partem dessas variáveis, então nenhuma troca de estado faz o símbolo pular. Armadilha: destino perto demais fica dentro do círculo de curva e o símbolo fica orbitando (por isso `novoAlvo` descarta destinos a menos de 80 px).
  - Implementação: `data-tela="flutuando | vibrando | explodindo | entrando"` no `.lcd-capa` (a física só roda em `flutuando`); `--delay` (fase da vibração), `--dx --dy` (explosão a partir do centro) e `--i` (ordem de entrada) também são sorteados em `flutuantes.js`. `prefers-reduced-motion`: sem física, vibração nem explosão (só um fade).

### Aberta (como um livro / celular dobrável)
A capa gira para a esquerda; a janela **cresce para a esquerda** sem a concha "pular".
- **Esquerda (verso da capa) = Painel multifunção:** LCD grande + fileira de botões de modo:
  - `HIST`: últimas ~20 contas; clicar numa delas manda o resultado para a calculadora.
  - `SCI`: teclas científicas (√, xʸ, π, sin/cos/tan, parênteses) que **inserem na expressão da direita**; o LCD da direita mostra `SCI` com esse modo ativo.
  - `TUTO`: 3–4 telas de dicas, com texto "digitado" no LCD.
  - `ANIM`: "protetor de tela" em pixel-art (marca própria, nada de Pokémon).
  - `⚙` (botão **CFG**): configurações num menu retrô dentro do LCD (clicar na linha avança o valor). A última linha, **SAIR**, só existe no app de desktop: o 1º clique pede confirmação (`CONFIRMA?`, vale 3 s), o 2º fecha o app (`Api.sair()`).
  - O modo escolhido fica salvo. Ao trocar: flicker do LCD + slide do conteúdo.
- **Direita (corpo) = calculadora padrão:** 3 LEDs pequenos no topo; LCD principal (expressão + resultado); grade de 10 botões azuis = dígitos 0–9; operadores menores; `=` destacado; `C`, `⌫` e botão **minimizar**.

### Animação de abrir
- Container com `perspective`; `.cover` com `transform-origin: left center`, `transform-style: preserve-3d`.
- Faces com `backface-visibility: hidden`; frente = capa externa, verso (`rotateY(180deg)`) = painel.
- Aberta: `.cover { transform: rotateY(-180deg) }`, easing com overshoot `cubic-bezier(.68,-0.2,.27,1.25)`.
- Sequência: botão afunda → LED pisca → capa "destrava" → gira → sombra some → as duas telas ligam (flicker) → boot `NUMDEX v1.0` → lente pulsa.
- Fechar = animação inversa. A janela só encolhe no `transitionend` da capa.

### Modo minimizado (aba lateral)
- Minimizar: se aberta, **fecha como um livro** → janela vira palco → a concha **desliza para a borda esquerda** (leve inclinação) → ao encostar, **se espreme** até virar a pílula → a janela encolhe para o tamanho da aba.
- Repouso: pílula pequena (~14×70px) com LED "respirando".
- Hover: expande estilo "ilha dinâmica" e mostra o último resultado num mini LCD.
- Arrastar move a aba para cima/baixo na borda esquerda (posição salva). Outras bordas + ímã = bônus.
- Clique restaura: a pílula estica de volta na forma da concha e desliza até a última posição (com overshoot). Ela volta **fechada**, e a conta que estava lá **continua lá** ao abrir.
- A aba é um `<button>` com `aria-label`.

### Configurações (salvas no localStorage)
```js
const padrao = {
  abaAtiva: true,          // false: minimizar só fecha a capa
  lado: 'esquerda',        // MVP: só 'esquerda' (outras bordas = bônus)
  pos: 50,                 // posição ao longo da borda, em %
  autoMin: 0,              // segundos sem uso até minimizar (0 = desligado)
  mostrarResultado: true,  // mostra último resultado na aba
  modoPainel: 'HIST',      // 'HIST' | 'SCI' | 'TUTO' | 'ANIM' | 'CONFIG'
  atalho: 'Ctrl+Alt+Space'
};
```

### Atalho global
- Padrão **`Ctrl+Alt+Espaço`**: `Ctrl+Alt+letra` = AltGr no teclado ABNT2 (roubaria `/`, `?`, `°`…), mas AltGr+Espaço não gera caractere. `Ctrl+Shift+Espaço` já é usado pelo VS Code e pelo Excel, e `Alt+Espaço` pelo Windows/PowerToys.
- Alternativas no `⚙`: `Ctrl+Shift+Alt+C` e a tecla Calculadora do teclado (`VK_LAUNCH_APP2`). Se a combinação estiver ocupada, o LCD mostra `ATALHO OCUPADO`.
- `atalho.py`: thread própria com laço `GetMessageW`; o `RegisterHotKey` precisa ser chamado **na mesma thread**. Com `WM_HOTKEY`, chama `evaluate_js("numdex.alternar()")`.

## Estrutura de pastas
A raiz do repositório é a própria pasta `CalcDex/`.
```
CalcDex/
├── CLAUDE.md
├── README.md
├── requirements.txt
├── .gitignore
├── app.py                 # pywebview: janela + classe Api exposta ao JS
├── atalho.py              # atalho global (RegisterHotKey via ctypes)
├── icone.ico              # ícone do .exe / área de trabalho (detalhado); 16 a 256 px, fundo transparente
├── icone-barra.ico        # ícone da janela / barra de tarefas (traço grosso, legível em 16 px)
├── docs/img/              # capturas do README (fechada, aberta, configuracoes, aba)
├── .github/workflows/pages.yml   # publica web/ no GitHub Pages (precisa ativar Pages = GitHub Actions)
└── web/
    ├── index.html
    ├── testes.html        # roda os casos de calculo.js no navegador (252 casos)
    ├── teste-janela.html  # checklist do passo 1 (python app.py --teste)
    ├── vendor/math.min.js # math.js 14 (local, funciona offline)
    ├── fonts/             # VT323 + Press Start 2P (OFL)
    ├── css/
    │   ├── base.css       # variáveis, cores, fontes
    │   ├── dex.css        # corpo, capa, flip 3D e sequência de abrir/fechar
    │   ├── telas.css      # LCD, scanlines, telinha viva (flutuar/agitar/vibrar/explodir)
    │   ├── painel.css     # tela esquerda (modos)
    │   └── aba.css        # minimizar/restaurar e a pílula
    └── js/
        ├── main.js        # ponto de entrada: liga botões, atalho e window.numdex
        ├── estado.js      # máquina de estados (abrir/fechar) e helpers de transição
        ├── config.js      # configurações no localStorage (try/catch + padrão)
        ├── movimento.js   # prefers-reduced-motion -> <html data-reduzir> (+ ?movimento=1)
        ├── janela.js      # ÚNICO que fala com o pywebview; no-op/página no navegador
        ├── equacao.js     # resolve equações com x (1º e 2º grau, frações algébricas); sem DOM, sem math.js
        ├── calculo.js     # math.js (Fraction) + aplicarTecla; sem DOM
        ├── casos-teste.js # casos usados por testes.html (e rodáveis no Node)
        ├── ui.js          # botões, teclado físico, LCD da calculadora
        ├── historico.js   # histórico (20) e última conta
        ├── painel.js      # tela da esquerda: HIST, SCI (grade de teclas), CFG (TUTO/ANIM = "EM BREVE")
        ├── flutuantes.js  # telinha viva da capa (física dos símbolos) e LED do peteleco/explosão
        ├── memoria.js     # economia de RAM: parado, pede ao WebView2 o nível de memória "baixo" (Api.memoria)
        └── aba.js         # minimizar, restaurar, hover, arrasto e autoMin
```

## Ordem de desenvolvimento
0. Preparação: git, `.gitignore`, `requirements.txt`, math.js e fontes locais.
1. **Teste da janela no Windows** (risco técnico): `app.py` com pywebview `frameless` + `on_top` + `transparent`. Checklist: transparência, cliques, clique atravessando a área transparente, `on_top`, arrasto, `resize` com `fix_point`, `move`, teste de "palco", escala 125%, `localStorage` persistindo. Se a transparência falhar, avaliar Tauri **antes** de seguir.
2. Visual estático: capa fechada, painel esquerdo e calculadora direita (sem animação), acertando proporções e cores.
3. Abrir/fechar como livro (flip 3D + sequência + janela crescendo para a esquerda).
4. Calculadora básica + frações com math.js (`testes.html` passando), entrada por clique e por teclado físico.
5. Telinha viva: símbolos flutuando + LED vermelho clicável (agitar / segurar → vibrar → explodir → números novos).
6. Minimizar → aba → restaurar (palco, deslize, pílula, hover, arrasto) + painel com `HIST` e `⚙` + `autoMin` + atalho global.
7. *(bônus)* Modos `SCI`, `TUTO`, `ANIM` do painel.
8. Empacotar `.exe` (PyInstaller), publicar no GitHub Pages, gravar GIF (ScreenToGif) e escrever README.

Passos 1–6 = MVP de portfólio.

## Roadmap v2 (planejado em 2026-12-14)
Objetivo: app **leve** (tamanho do `.exe` e RAM/CPU), **calculadora científica** e **uso fácil no dia a dia**. Fazer na ordem abaixo; a Fase 5 pode correr em paralelo.

**Fase 1: fração ⇄ decimal com vírgula** (prioridade)
- `avaliar()` em `calculo.js` devolve as duas formas (`decimal`, `fracao` ou null, `continuar`), no formato de máquina (ponto, sem milhar); `exibir()`/`formatarNumero()`/`formatarExpressao()` formatam só na hora de mostrar. O decimal tem até 10 dígitos significativos, vírgula e milhar (`0,3333333333`, `123.456,7`).
- `exibicao: 'decimal' | 'fracao'` em `config.js`. O indicador `FRAC` do `.lcd-status` vira o `<button>` **DEC/FRAC** (atalho de teclado: `F`), que fica apagado quando não há fração.
- A expressão no LCD também mostra vírgula (internamente continua `.`). O histórico guarda as duas formas; itens antigos são recalculados na leitura.
- Novos casos em `casos-teste.js`: vírgula, milhar, dízimas, negativos e alternância.
- **Casas decimais (extra da Fase 1, pedido do usuário):** dois botões `−,0` e `+,0` (`.botao-casas`, em `.lcd-status`, à direita) diminuem/aumentam as casas depois da vírgula, como no Excel (`0,3333333333` → `0,33`), para facilitar copiar e colar. `estado.casas` (null = automático) só afeta a **exibição**: `continuar` segue exato, e um `=`, dígito ou operador novo volta ao automático. Arredonda "meio para cima, longe do zero" e mantém as casas pedidas (`1,00`). Ficam **apagados** (`disabled` + `.ind-fraco`) sem resultado (digitando, ERRO), em resultado inteiro, com o LCD em FRAC mostrando fração, e o `+` também quando o decimal já aparece completo (`0,5` nunca vira `0,50`). Limite: 15 casas (`MAX_CASAS`). `limitesDeCasas()`/`mudarCasas()`/`resultadoNaTela()`/`arredondar()` em `calculo.js` (puras e testadas). O histórico guarda o valor automático.

**Fase 2: leveza (medir → otimizar → decidir sobre o Tauri)**
1. Medir a linha de base: RAM (Python + processos WebView2), CPU parada (aberta/fechada/minimizada), tamanho do `.exe` e tempo de abertura.
2. Motor de cálculo próprio (`web/js/motor.js`: tokenizador + parser descendente recursivo, classe `Fracao` com `BigInt`, sem `eval`) no lugar do math.js (630 KB, ~83% da pasta `web/`). Mantém a API de `avaliar()`, e `casos-teste.js` é a regressão. **Mudança grande: confirmar com o usuário antes de começar.**
3. CPU parada: parar o `requestAnimationFrame` de `flutuantes.js` e as animações CSS infinitas quando não estão visíveis (`visibilitychange`, aberta, minimizada).
4. PyInstaller: `--exclude-module`, `--onedir` e UPX; medir o ganho de cada um.
5. **Relatório Tauri × pywebview** com os números (tamanho, RAM, abertura, esforço de portar transparência DWM, palco, atalho global, ícones, `localStorage`, e a curva de Rust). **O usuário decide depois**, com os dados na mão.

**Fase 2: medições feitas (2026-12-14)** — `.exe` `--onefile` (Python 3.11, pywebview 6.2.1), Win11, 12 núcleos, app aberto de verdade com `--remote-debugging-port=9444` e `APPDATA` isolado:
- **Linha de base:** `.exe` 13,02 MB; abertura até a página pronta 2,3–2,7 s (o "~4,5 s" antigo era de outro PC); RAM privada fechada 178 MB / aberta 212 MB / minimizada 173 MB; CPU parada (% de um núcleo) fechada ~20 / aberta ~3 / **minimizada ~14**.
- **A RAM não é do Python:** dos ~175 MB, só ~59 MB são o processo Python; o resto (~120–150 MB) são 6 processos `msedgewebview2`, que um app Tauri também teria. Trocar a casca economiza ≲ 60 MB de RAM e ~5 MB de disco (insumo do relatório do passo 5).
- **A CPU é do JS/CSS, não do Python (0,5%):** diagnóstico por processo via CDP: capa fechada = o laço de física dos símbolos (rAF parado: 0,4%); aba minimizada = só o LED `aba-respira` (sem ele: 0%).
- **Armadilha (não remover):** `will-change`, `contain` e animar só `opacity` **não** reduziram nada. Na janela transparente (vidro do DWM) o custo é por **quadro apresentado**, não pelo desenho (~0,3% de um núcleo por quadro/s). O que adianta é **menos quadros por segundo**. Por isso: LED em `steps(8)` (`aba.css`, ~6 q/s) e símbolos a 30 q/s no passeio calmo e 60 q/s só no peteleco/giro (`agitado()` em `flutuantes.js`; verificado no Chromium: 30 → 60 → 30 q/s). Re-medido no `.exe`: ver "Fase 2: otimização de RAM" (um jogo aberto com ~240% de CPU e o `dwm` a 53% tornaram inúteis as medições da 2ª rodada).
- **Tamanho:** o PYZ (5,4 MB) carregava setuptools, pkg_resources, packaging, distutils, pydoc e unittest (~1,9 MB inúteis). `--exclude-module setuptools --exclude-module pkg_resources --exclude-module distutils --exclude-module _distutils_hack --exclude-module pydoc --exclude-module pydoc_data --exclude-module unittest --exclude-module test` dá **10,66 MB** (testado rodando: virou o comando de build em "Como rodar"). **Não excluir `ssl`** (−1,6 MB): `webview/http.py` faz `import ssl` no topo e o app quebraria na partida. Piso realista com Python: ~10,5 MB.
- Para medir de novo: abrir o `.exe` com `APPDATA` isolado e CDP na 9444, ler o "private working set" (`Win32_PerfFormattedData_PerfProc_Process.WorkingSetPrivate`) e o tempo de CPU (`KernelModeTime + UserModeTime`) de TODOS os processos do app (o exe + os `msedgewebview2` do perfil dele) durante 10 s por estado; `numdex.abrir()` / `numdex.minimizar()` trocam o estado. Cuidado: as janelas são `on_top`.
**Fase 2: otimização de RAM (2026-12-15)** — medido no `.exe` real (RAM privada somada dos 8 processos; PC sem jogo). Antes → depois, em regime estável: capa fechada **205 → 143–148 MB**, aberta **156 → 122 MB**, minimizada **165 → 124 MB**.
- **Economia de RAM (`memoria.js`, `janela.memoria()`, `Api.memoria()` em `app.py`):** pede ao WebView2 `CoreWebView2.MemoryUsageTargetLevel = Low` (API oficial da Microsoft) quando o app está parado: **3 s** com a aba minimizada, **30 s** com a concha fechada/aberta. Qualquer atividade (mouse, teclado, mudança de `data-modo`/`data-fase`/`data-animando`, inclusive pelo atalho global) volta ao `Normal`. Medido: renderer da aba 47 → 5–8 MB (−42 MB), CPU parada 4,9 → 1,1%, 1ª resposta do renderer ~1 ms, hover expande em ~45 ms. Parado 30 s com a concha fechada ou aberta: −18 MB. Opção `ECONOMIA DE RAM` no CFG (`config.economiaRam`, padrão SIM; só aparece no desktop; o menu CFG agora rola, como o HIST).
  - O nível **não volta sozinho ao normal**: quem pede "baixo" tem de pedir "normal". `form.Invoke` é obrigatório (o WebView2 só aceita a thread da interface).
  - `TrySuspend` NÃO serve: exige `IsVisible = false`, e a pílula é visível. Não misturar os dois.
- **Laço dos símbolos (`flutuantes.js`):** em regime estável o renderer da capa fechada ficou em **34 MB (antes 78 MB)**. Forçar uma coleta de lixo derruba o antigo para 34 MB: ~44 MB eram lixo acumulado pelo laço a 60 q/s. Sem vazamento (estável por 3 min). Há um **pico transitório** (~70–90 MB) nos primeiros ~30 s depois de carregar a página: medir RAM só depois de ≥ 60 s.
- **CPU:** aba minimizada 13,8% → 5,5% (medição alternada A B A B entre os dois `.exe`). **Capa fechada: ganho NÃO provado** (8–16% entre execuções iguais; na mesma sessão deu 9,2% × 11,2%): o ruído da máquina (Spotify/Steam/jogos usando a GPU) é maior que o efeito. Se importar, investigar com o Chrome Tracing / DevTools Performance.
- **math.js (630 KB): não vale trocar.** Descontando um controle de 1 script: heap JS +2,8 MB, renderer +8 MB (4–5% do total), CPU zero (só roda no `=`). Opção barata futura: *custom bundle* (`mathjs/number` + Fraction).
- **Camadas do Chromium: nada a otimizar.** 21–23 layers, ~3 MB de textura (LayerTree via CDP); o renderer cresce só ~4 MB ao abrir. O "+33 MB" de uma medição anterior era ruído.
- **Custo da casca (a mesma página, host medido à parte):** Python (código-fonte) 43,7 MB; `.exe` PyInstaller antigo 59,7 MB; `.exe` enxuto 45,3 MB; **host C# mínimo (WinForms + WebView2, sem Python) 6,3 MB**, abrindo em 0,6 s (contra ~1,7 s). O WebView2 fica em ~115–135 MB nos quatro. Ganho estimado de trocar a casca: ~40 MB (aba ≈ 83 MB). O C# compila com o `csc.exe` do .NET Framework que já vem no Windows, com as DLLs que o pywebview traz. **Decisão do usuário (2026-12-15): não trocar agora**; dá para retomar com estes números. Para a origem estável do `localStorage` num host novo: `SetVirtualHostNameToFolderMapping` no lugar da porta fixa 42017.
- **Não adotado (de propósito):** `--disable-gpu` (a Microsoft desaconselha), flags do Chromium em produção (não suportadas), `EmptyWorkingSet` (só muda o número do Gerenciador), V8 `--lite-mode` (~2 MB de ganho, com custo de CPU), destruir/recriar o WebView, trocar a interface por Slint/Qt/Sciter.
- **Como medir (armadilhas):** abrir o `.exe` com `APPDATA` isolado e CDP na 9444; somar `WorkingSetPrivate` (o "Memória" do Gerenciador) de TODOS os processos do app (o exe + os `msedgewebview2` da pasta de dados dele), rotulando pelo `--type=` (gpu-process, renderer, utility, crashpad); comparar duas versões **alternando** (A B A B) na mesma sessão; fechar jogos e apps pesados antes. As janelas são `on_top`.

**Fase 3: modo SCI no painel esquerdo (feito em 2026-12-15)**
- `desenharSci()` em `painel.js`: grade 4×4 dentro do LCD (`.sci-grade`, `.sci-tecla` em `painel.css`): `DEG/RAD` (salvo em `config.angulo`), `INV`, `π`, `e` / `sin cos tan √` / `log ln xʸ x²` / `n! 1/x ( )`. `INV` troca sin/cos/tan pelas inversas (`sin⁻¹`…), `log` por `10ˣ` e `ln` por `eˣ`, e desliga sozinho depois de uma tecla (não é salvo). A 5ª fileira (`x`, `a/b`, `=`, `←`, `→`) foi acrescentada na Fase 3b (equações); o painel não tem mais fileira livre.
- As teclas chamam `apertarTecla()` de `ui.js` (mesmas travas dos botões: só com a concha aberta e parada). O ângulo vai no estado (`estado.angulo`, copiado de `config` em `apertar`).
- Cada tecla entra na expressão como um "pedaço" (`FUNCOES`, `CONSTANTES`, `POSFIXOS` em `calculo.js`): `sin(`, `π`, `²`, `⁻¹`, `!`, `^`. Multiplicação implícita: `2π` → `2×π`, `2sin(` → `2×sin(`, `5²3` → `5²×3`. O `⌫` apaga o pedaço inteiro (`sin(`, `⁻¹`). `^` e pós-fixos só entram depois de um valor; depois de `^` só o `−`. Depois de `=`, `^` e pós-fixos continuam a partir do resultado, entre parênteses se for fração ou negativo: `(2/3)²` = 4/9 (sem os parênteses, `2/3²` daria 2/9).
- Indicador `SCI` do LCD da direita aceso com o painel no modo SCI. Teclado físico: `^`, `!` e `p` (π).
- Os sobrescritos (`² ¹ ⁻ ʸ ˣ`) entraram no `unicode-range` da fonte `Simbolos` (`base.css`): a VT323 não os tem.
- Testes: 153 casos (55 novos: valores, DEG × RAD, erros de domínio, exatidão de x²/1/x, teclas, ⌫, continuação) + 23 verificações de interface no Edge headless.

**Fase 3b: equações com x e fração empilhada a/b (feito em 2026-12-15, a pedido do usuário; decisões: até 2º grau, fração empilhada com cursor, teclas na 5ª fileira do SCI)**
- `equacao.js`: parser próprio (sem eval e sem math.js) que leva a conta a polinômio/polinômio com frações exatas (BigInt), resolve `P(x)=0` (1º grau; Bhaskara com raiz exata se o delta é quadrado perfeito, senão `{aprox}`), e **descarta raízes que zeram denominador** (`restricoes`: `(x²−1)/(x−1)=2` dá SEM SOLUÇÃO). Mensagens curtas no LCD: `SEM SOLUÇÃO`, `SEM RAIZ REAL`, `QUALQUER x`, `SÓ ATÉ GRAU 2`, `FALTA O =`, `FALTA x`, `ERRO`. Função/`2^x` com x = ERRO (sem modo numérico).
- Fração empilhada = **texto com marcadores** `⟦cima⁄baixo⟧` (sempre completos; sem fração dentro de fração). `avaliar()` a troca por `((cima)÷(baixo))` (`expandirFracoes`), então `a/b` também vale em contas comuns. `ui.js` (`montarExpressao`) desenha numerador/barra/denominador e o cursor; `.lcd-expressao` agora tem 34 px de altura mínima (o LCD da calculadora cresceu 14 px e o teclado desceu 10 px).
- **Cursor:** `estado.recuo` = quantos caracteres há depois do cursor (0 = no fim; estados salvos sem `recuo` seguem valendo). Todas as regras de `aplicarTecla` olham só o texto `antes` do cursor; `←`/`→` movem (blocos como `sin(` e `⁻¹` valem um passo), `⌫` nos marcadores só move o cursor ou desfaz a fração vazia. Depois de `=`, `←`/`⌫`/`→` reabrem a conta.
- Teclas: `x` (vira `2×x`), `a/b` (um número antes vira o numerador; cursor no denominador), `==` (o `=` DA equação; a tecla `=` calcula; só 1, fora de fração/parêntese aberto) e `←` `→`. O `=` calcula uma equação quando a conta tem `x` ou `=`. Resultado: `x=1/100` / `x=0,01`; duas raízes opostas `x=±2`; duas quaisquer em duas linhas (`data-tam="duas"`); duas raízes deixam `continuar` vazio (operador depois é ignorado) e desligam os botões de casas. `estado.equacao` e `estado.raizes` também entram no histórico (`textoDoItem`).
- **Teclado físico mudou:** `x` agora é a variável (a multiplicação é só `*`); `a` = a/b; setas movem o cursor; `=` escreve o sinal da equação se já há x e ainda não há `=` (Enter sempre calcula).
- SCI: 5ª fileira (x, a/b, =, ←, →) em grade de 20 colunas, teclas com 28 px. **A 5ª fileira que a Fase 4 reservava para a memória (M+ M− MR MC) foi usada aqui:** a memória precisará de outro lugar.
- Testes: 252 casos no Node (99 novos). **A parte visual (fração empilhada, cursor, 5ª fileira, alturas do LCD) ainda NÃO foi conferida no navegador/.exe**: fazer isso primeiro.

**Fase 4: uso no dia a dia**
- `%` comercial (`200+10%` = 220; `50×10%` = 5).
- Ctrl+C (copia o resultado como exibido) e Ctrl+V (cola um número validado). Hoje `ui.js` ignora teclas com Ctrl: abrir exceção só para C e V.
- Atalho global **abre pronto para digitar** (restaura + abre a capa + `janela.focar()`), com a opção **ANIMAÇÃO RÁPIDA** no CFG.
- Separador de milhar (sai da Fase 1).
- Memória `M+ M− MR MC` no `localStorage`, com o indicador `M` no LCD. As teclas precisam de um lugar novo: a 5ª fileira do SCI virou a das equações (Fase 3b) e o teclado da direita não tem espaço livre (ideia: 6ª fileira com teclas menores, ou um modo MEM no painel).

**Fase 5: fechar o passo 8**: Pages, GIF, `LICENSE` (sugestão MIT) e teste com escala de 125%.

## Como rodar
- Interface (desenvolvimento): abrir `web/index.html` com a extensão **Live Server** do VS Code.
- Testes do cálculo: abrir `web/testes.html` no Live Server (esperado: 252/252).
- Abrir num navegador **de verdade** (não no painel do VS Code): a concha aberta tem 660 px e fica cortada em painéis estreitos.
- Animações: se o Windows estiver com "Mostrar animações" desligado, tudo vira fade. Forçar: `index.html?movimento=1` ou `CFG → ANIMAÇÕES → SEMPRE`.
- Node.js (opcional) só serve para checar JS (`node --check arquivo.js`) e rodar os casos de teste fora do navegador.
- Desktop: `python -m venv .venv` → `.venv\Scripts\activate` → `pip install -r requirements.txt` → `python app.py`.
- Ver cada estado visual: `python app.py --modo=aberta` (ou `--modo=fechada`). No navegador: `index.html?modo=aberta&fundo=1`.
- Medidas: cada face = 300×500 px; janela fechada 360×560, aberta 660×560 (margem de 30 px). `--escala` em `base.css` escala tudo (via `zoom`), mas `LARGURA_*`/`ALTURA_JANELA` em `app.py` precisam acompanhar.
- Build: `pyinstaller --onefile --noconsole --name Numdex --icon icone.ico --add-data "web;web" --add-data "icone-barra.ico;." --exclude-module setuptools --exclude-module pkg_resources --exclude-module distutils --exclude-module _distutils_hack --exclude-module pydoc --exclude-module pydoc_data --exclude-module unittest --exclude-module test app.py` (gera `dist\Numdex.exe`, ~10,7 MB, abre em ~1,7 s). Os `--exclude-module` tiram ~2,4 MB, **14 MB de RAM** e ~1 s da abertura (o setuptools/pkg_resources eram carregados na partida). **NÃO excluir `ssl`**: `webview/http.py` faz `import ssl` no topo e o app quebra na partida. Testado: 15 verificações funcionais no `.exe` (ver "Fase 2: otimização de RAM").

## Convenções
- Nomes de variáveis, funções e comentários em **português**.
- CSS: variáveis em `:root` para cores e tamanhos. Nada de cores "soltas" fora de `base.css`.
- Commits pequenos e descritivos, em português (ex.: `feat: flip 3D da capa`).
- Ao terminar cada passo da ordem de desenvolvimento, atualizar a seção **Status** abaixo.

## Status
- [x] 0. Preparação (git, estrutura, math.js 14.9.1 e fontes locais)
- [x] 1. Teste da janela no Windows (Python 3.14, pywebview 6.2.1: transparência, cliques, arrasto, resize com ponto fixo e `localStorage` OK; pywebview mantido, Tauri descartado)
- [x] 2. Visual estático (capa fechada, painel HIST, calculadora; estados por `data-modo`, sem transição ainda)
- [x] 3. Abrir/fechar como livro (estado.js, janela.js, sequência em dex.css; testado no Chromium, falta conferir no .exe real e escala 125%)
- [x] 4. Calculadora básica + frações (calculo.js + ui.js + testes.html 38/38; teclado físico; sqrt/sin com fração ficam para o passo 7)
- [x] 5. Telinha viva (flutuantes.js + telas.css; clique rápido, segurar, explodir e números novos testados no Chromium)
- [x] 6. Minimizar/aba/restaurar + painel (HIST, CFG) + atalho (testado no app real: palco, aba, hover, arrasto, autoMin e atalho global; `Ctrl+Alt+Espaço` estava ocupado no PC de desenvolvimento)
- [~] 7. Painel: SCI feito (Fase 3 do roadmap v2); TUTO e ANIM pendentes
- [~] 8. Build, Pages, GIF e README (feitos: build testado, README com capturas, workflow do Pages, repositório criado e enviado; faltam: ativar o Pages, GIF, licença)

### Roadmap v2 (ver seção acima)
- [x] Fase 1. Fração ⇄ decimal com vírgula (botão DEC/FRAC no LCD + tecla F; tecla `,` na tela; histórico e última conta da v1 migrados na leitura; 98/98 casos no Node + 13 verificações de UI no Edge headless via CDP; botões de casas decimais: ver acima, +22 verificações de UI)
- [x] Fase 2. Leveza: RAM −25 a −30% (economia de RAM por nível de memória, build enxuto, laço dos símbolos a 30 q/s, LED em degraus; ver "Fase 2: otimização de RAM"). Decidido: manter o math.js (~8 MB, zero de CPU) e não trocar a casca Python por C# agora (−40 MB estimados; números registrados)
- [x] Fase 3. Modo SCI no painel esquerdo (153/153 casos no Node + 23 verificações de interface no Edge headless; ver "Fase 3")
- [~] Fase 3b. Equações com x + fração empilhada a/b (lógica testada 252/252; falta conferir o visual no navegador/.exe)
- [ ] Fase 4. Dia a dia: %, Ctrl+C/V, atalho abre pronto, milhar, memória M+ M− MR MC
- [ ] Fase 5. Fechar o passo 8 (Pages, GIF, LICENSE, escala 125%)

### Estado atual e pendências (para retomar em outro chat)
- **MVP (passos 1–6) completo e o `.exe` (PyInstaller) testado**: 31 verificações no app empacotado (calculadora e frações, arrasto da janela com mouse real, minimizar → aba → hover → arrasto da aba → clique para restaurar, atalho global, ícone, `localStorage` entre execuções). Scripts de teste ficam fora do repositório (CDP na porta 9444; usar outro `APPDATA` para não mexer nas configurações reais).
- **TUTO e ANIM** ainda mostram "EM BREVE" em `painel.js` (o SCI foi feito na Fase 3).
- **Primeiro: conferir o visual da Fase 3b** (fração empilhada, cursor, 5ª fileira do SCI e as alturas novas do LCD/teclado no navegador e no `.exe`; só a lógica foi testada, 252/252). **Depois: Roadmap v2, Fase 4** (dia a dia: %, Ctrl+C/V, atalho abre pronto, memória M+ M− MR MC, ainda sem lugar definido: ver Fase 4). O passo 8 segue pendente em paralelo — (repositório já criado e enviado) ativar Settings > Pages > Source = GitHub Actions (o `pages.yml` já existe), gravar o GIF (ScreenToGif) para o topo do README, escolher a licença (ainda não há `LICENSE`; math.js é Apache-2.0, fontes OFL). O README já existe (com capturas em `docs/img/`, geradas por CDP com fundo transparente).
- **Histórico limpo (2026-12-14):** os ícones antigos com Pokébola foram removidos do histórico local (`filter-branch`; `icone.ico` agora só nasce no commit dos ícones novos). A branch local `backup-antes-de-limpar` guarda o histórico original (com Pokébola): **nunca dar push nela**; pode ser apagada depois do push. Repositório publicado em https://github.com/JMarcosPD/numdex (só a `main` foi enviada).
- **Fechar normalmente grava o `localStorage`; matar o processo (`taskkill /F`, Gerenciador) perde as últimas alterações** (o Chromium grava em lotes).
- Ainda **não testado**: escala do Windows em 125% (o PC de desenvolvimento está em 100%, tela 1366x768).
- Atalho global: `Ctrl+Alt+Espaço` (padrão) está **ocupado** no PC de desenvolvimento (o CFG avisa `ATALHO OCUPADO`). `Ctrl+Shift+A` foi adicionado como opção do CFG e registra aqui, mas **rouba a combinação de todos os apps** enquanto o Numdex roda (Chrome/Edge: buscar abas; Firefox: Add-ons; Word: maiúsculas; VS Code: comentário em bloco; Teams/Asana/Adobe também a usam). Por isso não virou padrão; decisão do usuário.
- Teste de ponta a ponta sem mexer à mão: ver "Armadilhas da aba e do atalho" (CDP no WebView2 na porta 9444).
- Os commits seguem em português e terminam com a linha `Co-Authored-By`.
