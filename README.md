<div align="center">

# 📟 Numdex

**Uma calculadora de desktop com cara de enciclopédia portátil retrô.**
Uma "concha" vermelha que abre como um livro, com tela LCD verde, lente azul e LEDs.

![Windows](https://img.shields.io/badge/plataforma-Windows-0078D6?logo=windows&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.14-3776AB?logo=python&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![math.js](https://img.shields.io/badge/math.js-14.9-DC0A2D)
![pywebview](https://img.shields.io/badge/pywebview-%E2%89%A56.1-4B8BBE)
![Sem frameworks](https://img.shields.io/badge/front--end-sem%20frameworks-2B2B2B)

<img src="docs/img/fechada.png" alt="Numdex fechada" height="420"> <img src="docs/img/aberta.png" alt="Numdex aberta, com histórico e calculadora" height="420">

</div>

---

## ✨ O que é

O **Numdex** é um projeto de portfólio que mistura uma calculadora de verdade (com **frações exatas**) com uma interface cheia de personalidade: o foco é o **visual e as animações**, tudo feito à mão com **HTML, CSS e JavaScript puros** (sem React, Vue ou qualquer framework) dentro de uma janela de desktop criada com **Python + pywebview**.

> O visual é *inspirado* em enciclopédias portáteis retrô, mas tem forma, nome e detalhes próprios. Veja o [aviso legal](#-aviso-legal).

### Destaques

| | |
|---|---|
| 📖 **Abre como um livro** | Flip 3D em CSS puro (`perspective`, `rotateY`, `backface-visibility`). A janela do Windows cresce para a esquerda junto com a capa. |
| ➗ **Frações exatas** | `1/3 + 1/6 = ½`. Nada de `0.49999…`. Frações simples aparecem como `½`, `¾`. |
| 🔢 **Telinha viva** | Na capa fechada, números e símbolos flutuam pela tela com física própria. Clique rápido no LED vermelho = **peteleco**; segurar 3 s = vibra, **explode** e entram números novos. |
| 📌 **Aba lateral** | Minimizar fecha a concha, desliza até a borda da tela e vira uma **pílula** que "respira". Passe o mouse e ela expande (estilo ilha dinâmica) mostrando o último resultado. |
| ⌨️ **Atalho global** | Mostra/esconde a calculadora de qualquer lugar do Windows (`RegisterHotKey`, sem hook de teclado). |
| 🗂️ **Histórico e configurações** | O painel esquerdo guarda as últimas 20 contas e um menu de configurações dentro do próprio LCD. |
| 🌐 **Demo web** | O mesmo código roda no navegador (GitHub Pages): as funções que dependem do desktop viram *no-ops*. |
| ♿ **Movimento reduzido** | Respeita `prefers-reduced-motion`: animações viram fades curtos. |

<div align="center">

<img src="docs/img/configuracoes.png" alt="Menu de configurações no LCD" height="300"> <img src="docs/img/aba.png" alt="Aba lateral expandida" height="300">

*Configurações dentro do LCD · a aba lateral com o último resultado*

</div>

---

## 🧰 Tecnologias

| Camada | Tecnologia | Para quê |
|---|---|---|
| Interface | **HTML5 + CSS3** | Estrutura, plástico com volume (gradientes + `box-shadow`), LCD com scanlines, flip 3D e todas as animações |
| Lógica da UI | **JavaScript (ES modules)** | Máquina de estados, física dos símbolos, teclado, histórico, configurações |
| Matemática | **[math.js](https://mathjs.org) 14** com `number: 'Fraction'` | Avalia expressões com frações exatas (nunca usa `eval()`) |
| Casca desktop | **Python 3.14 + [pywebview](https://pywebview.flowrl.com) ≥ 6.1** | Janela sem moldura, transparente, sempre no topo, sobre o WebView2 |
| Integração com o Windows | **`ctypes`** (Win32) | Atalho global (`RegisterHotKey`), transparência (DWM), área útil da tela, ícone/AppUserModelID |
| Empacotamento | **PyInstaller** (`--onefile --noconsole`) | Gera o `Numdex.exe` (~14 MB) |
| Persistência | **`localStorage`** | Configurações, histórico, última conta e posição da aba |
| Fontes | **VT323** e **Press Start 2P** (OFL) | LCD e rótulos pequenos |
| Deploy da demo | **GitHub Actions + GitHub Pages** | Publica a pasta `web/` |

**Proporção do código:** ~1.700 linhas de JavaScript, ~1.400 de CSS, ~470 de HTML e ~430 de Python.

---

## 🏗️ Arquitetura

### Visão geral

```
┌────────────────────────────── Numdex.exe ──────────────────────────────┐
│                                                                        │
│   app.py (Python)                          web/ (HTML + CSS + JS)      │
│  ┌──────────────────────────┐   pywebview  ┌────────────────────────┐  │
│  │ janela frameless         │◀────────────▶│ index.html             │  │
│  │ transparente + on_top    │   js_api     │  ├─ css/  (visual)     │  │
│  │ classe Api (mover,       │              │  └─ js/   (comportam.) │  │
│  │   redimensionar, sair…)  │              │      ▲                 │  │
│  ├──────────────────────────┤              │      │ ÚNICA ponte     │  │
│  │ atalho.py                │ evaluate_js  │   janela.js            │  │
│  │ thread + RegisterHotKey  │─────────────▶│   (no-op no navegador) │  │
│  └──────────────────────────┘ numdex.      └────────────────────────┘  │
│                               alternar()                               │
└────────────────────────────────────────────────────────────────────────┘
```

A regra de ouro: **só `web/js/janela.js` fala com o pywebview** (`window.pywebview.api`). Em um navegador comum, as mesmas funções viram *no-ops* (ou devolvem a própria página). Resultado: **o mesmo código serve ao `.exe` e à demo web**.

### Máquina de estados controlada por atributo

O JavaScript **nunca anima nada diretamente**. Ele só troca atributos no elemento raiz (`#dex`) e o CSS faz o resto:

```
            abrir                    minimizar
  ┌─────────┐ ───▶ ┌────────┐ ──────────────────▶ ┌─────────────┐
  │ fechada │      │ aberta │                     │ minimizada  │
  └─────────┘ ◀─── └────────┘ ◀────────────────── └─────────────┘
       ▲   fechar                  restaurar (volta fechada)  │
       └──────────────────────────────────────────────────────┘
```

| Atributo | Valores | Função |
|---|---|---|
| `data-modo` | `fechada` · `aberta` · `minimizada` | Estado atual |
| `data-fase` | `min-vai`, `res-vem`… | Sub-etapa de uma animação |
| `data-animando` | `sim` | Durante qualquer transição a UI **ignora cliques** |
| `data-tela` (LCD da capa) | `flutuando` · `vibrando` · `explodindo` · `entrando` | Estado da telinha viva |
| `html[data-reduzir]` | — | Movimento reduzido ligado |

### A técnica do "palco"

Uma janela do sistema é um **retângulo** e não acompanha o CSS. Para a concha poder girar, deslizar e se espremer *sem cortar*:

1. Antes da animação, o Python **aumenta a janela** para caber o movimento inteiro (a área extra é transparente).
2. O CSS anima.
3. No `transitionend`, a janela **encolhe** para o tamanho do estado final.

Detalhes que deram trabalho (e estão resolvidos no código): a transparência real usa o "vidro" do DWM (`DwmExtendFrameIntoClientArea`), a troca de coordenadas é feita no evento `resize` para o WebView2 não mostrar um quadro antigo na origem nova, e os `@keyframes` usam `translate`/`rotate`/`scale` separados (cada um com uma só curva) para não ter "tranco".

### Física da telinha viva

`flutuantes.js` roda a cada quadro (`requestAnimationFrame`). Cada símbolo sorteia um destino em qualquer ponto da telinha, **curva** até ele e sorteia outro; ricocheteia nas bordas, mas **atravessa os outros símbolos**. O JS escreve apenas `--cx`, `--cy` e `--rot`; o `transform` é montado no CSS, então vibrar, explodir e entrar partem dessas variáveis e **nada pula** na troca de estado.

### Estrutura de pastas

```
CalcDex/
├── app.py                  # pywebview: janela, transparência, classe Api exposta ao JS
├── atalho.py               # atalho global (RegisterHotKey via ctypes, thread própria)
├── icone.ico               # ícone do .exe / área de trabalho
├── icone-barra.ico         # ícone da janela / barra de tarefas
├── requirements.txt
├── CLAUDE.md               # decisões, armadilhas e estado do projeto
├── docs/img/               # capturas de tela do README
├── .github/workflows/
│   └── pages.yml           # publica web/ no GitHub Pages
└── web/
    ├── index.html
    ├── testes.html         # roda os 153 casos de calculo.js no navegador
    ├── teste-janela.html   # checklist de testes da janela (python app.py --teste)
    ├── vendor/math.min.js  # math.js 14 (local, funciona offline)
    ├── fonts/              # VT323 + Press Start 2P
    ├── css/
    │   ├── base.css        # variáveis (cores, tamanhos) e fontes
    │   ├── dex.css         # corpo, capa, flip 3D, sequência de abrir/fechar
    │   ├── telas.css       # LCD, scanlines, telinha viva
    │   ├── painel.css      # tela da esquerda (HIST, CFG…)
    │   └── aba.css         # minimizar/restaurar e a pílula
    └── js/
        ├── main.js         # ponto de entrada: liga botões, atalho, window.numdex
        ├── estado.js       # máquina de estados (abrir/fechar)
        ├── config.js       # configurações no localStorage (try/catch + padrão)
        ├── movimento.js    # prefers-reduced-motion → <html data-reduzir>
        ├── janela.js       # ÚNICA ponte com o pywebview (no-op no navegador)
        ├── calculo.js      # math.js (Fraction) + aplicarTecla; sem DOM
        ├── casos-teste.js  # casos usados por testes.html
        ├── ui.js           # botões, teclado físico, LCD da calculadora
        ├── historico.js    # histórico (20) e última conta
        ├── painel.js       # tela da esquerda: HIST, SCI, CFG
        ├── flutuantes.js   # física dos símbolos e LED do peteleco/explosão
        ├── memoria.js      # economia de RAM: parado, pede ao WebView2 o nível de memória "baixo"
        └── aba.js          # minimizar, restaurar, hover, arrasto e auto-minimizar
```

### Decisões de projeto

- **Nunca `eval()`.** Toda expressão passa pelo math.js; o `evaluate` original é guardado e a versão exposta é bloqueada.
- **Frações exatas** com `math.create().config({ number: 'Fraction' })`.
- **Leitura do `localStorage` sempre em `try/catch`**, voltando ao padrão se falhar.
- **Cores só em `base.css`** (variáveis em `:root`); nenhuma cor "solta" nos outros arquivos.
- **Sem frameworks de front-end**: código simples e legível, comentado em português.

---

## 🚀 Como rodar

### Só a interface (navegador)

Abra `web/index.html` com a extensão **Live Server** do VS Code (ou qualquer servidor estático) **em uma aba normal do navegador** — a concha aberta tem 660 px de largura.

- Ver cada estado: `index.html?modo=aberta&fundo=1` (ou `?modo=fechada`).
- Forçar animações mesmo com "Mostrar animações" desligado no Windows: `index.html?movimento=1`.
- Testes do cálculo: abra `web/testes.html` (esperado: **153/153**).

### App de desktop (Windows)

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python app.py                  # ou: python app.py --modo=aberta
```

### Gerar o `.exe`

```powershell
pyinstaller --onefile --noconsole --name Numdex --icon icone.ico `
  --add-data "web;web" --add-data "icone-barra.ico;." `
  --exclude-module setuptools --exclude-module pkg_resources --exclude-module distutils `
  --exclude-module _distutils_hack --exclude-module pydoc --exclude-module pydoc_data `
  --exclude-module unittest --exclude-module test app.py
```

Gera `dist\Numdex.exe` (~10,7 MB, abre em ~1,7 s). Os `--exclude-module` tiram módulos de instalação e de testes que o app nunca usa (menos 2,4 MB no arquivo e 14 MB de RAM). Não exclua o `ssl`: o pywebview o importa na partida.

### Atalho global

O padrão é `Ctrl+Alt+Espaço`. Se outro programa já usar a combinação, o LCD de configurações mostra `ATALHO OCUPADO`, e dá para alternar entre outras opções (`Ctrl+Shift+Alt+C`, `Ctrl+Shift+A`, tecla Calculadora do teclado).

---

## 🗺️ Roadmap

- [x] Janela transparente, sem moldura e arrastável
- [x] Visual estático (capa, painel e calculadora)
- [x] Abrir/fechar como livro
- [x] Calculadora com frações exatas e teclado físico
- [x] Resultado em decimal (com vírgula e milhar) ou fração, escolhido no botão DEC/FRAC do LCD
- [x] Botões `−,0` / `+,0` para diminuir ou aumentar as casas decimais (arredondamento como no Excel, bom para copiar e colar)
- [x] Telinha viva (flutuar, peteleco, vibrar, explodir)
- [x] Aba lateral, histórico, configurações e atalho global
- [x] Empacotamento em `.exe`
- [x] Economia de RAM: parado, o app pede ao WebView2 o nível de memória baixo (a aba minimizada cai ~42 MB); opção no menu CFG
- [x] Modo **SCI** no painel esquerdo: sin/cos/tan e inversas (graus ou radianos), log, ln, 10ˣ, eˣ, √, xʸ, x², 1/x, n!, π, e
- [ ] Modo **TUTO** (dicas com texto "digitado")
- [ ] Modo **ANIM** (protetor de tela em pixel-art)
- [ ] Testar com escala do Windows em 125%
- [ ] Outras bordas para a aba + ímã

---

## 📜 Créditos

- [math.js](https://mathjs.org) — Apache-2.0
- [VT323](https://fonts.google.com/specimen/VT323) e [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) — SIL Open Font License
- [pywebview](https://pywebview.flowrl.com) e [PyInstaller](https://pyinstaller.org)
- Desenvolvido com **[Claude Code](https://claude.com/claude-code)** como exercício de desenvolvimento com IA.

## 📄 Licença

O código do Numdex está sob a licença **MIT** (ver [`LICENSE`](LICENSE)). Os componentes de terceiros mantêm as próprias licenças, e os textos acompanham os arquivos:

- math.js: Apache-2.0 ([`web/vendor/mathjs-LICENSE.txt`](web/vendor/mathjs-LICENSE.txt), [`NOTICE`](web/vendor/mathjs-NOTICE.txt))
- VT323 e Press Start 2P: SIL OFL 1.1 ([`web/fonts/`](web/fonts/LEIA-ME.md))

## 🔒 Privacidade

O Numdex **não coleta, não envia e não compartilha** nenhum dado. Não tem conta, telemetria, analytics nem cookies, e não acessa a internet (fontes e math.js vêm junto com o app).

- **App de desktop:** o histórico (últimas 20 contas), a última conta e as configurações ficam só no seu computador, no armazenamento local do WebView2 (`%APPDATA%\Numdex`). Para apagar tudo, feche o app e apague essa pasta.
- **Demo web:** os mesmos dados ficam só no `localStorage` do seu navegador. Para apagar, limpe os dados do site no navegador. A hospedagem (GitHub Pages) pode registrar acessos conforme a [política de privacidade do GitHub](https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement).
- O servidor HTTP interno do app de desktop escuta só em `127.0.0.1` (não é acessível por outros computadores da rede).

## ⚖️ Aviso legal

O Numdex é um projeto pessoal de estudo e portfólio. O design é **inspirado** no estilo das enciclopédias portáteis retrô dos anos 90, mas **não usa** nome, logo, Pokébola ou qualquer marca registrada, e **não tem qualquer ligação** com a Nintendo, a Game Freak, a Creatures ou a The Pokémon Company.
