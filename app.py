"""Numdex — casca desktop (pywebview).

Cria uma janela sem moldura, transparente e sempre no topo, e expõe a classe
`Api` ao JavaScript (acessível em `window.pywebview.api`).

Uso:
    python app.py                 # app normal (web/index.html)
    python app.py --teste         # página de teste da janela (passo 1)
    python app.py --modo=aberta   # (desenvolvimento) já mostra a calculadora aberta
"""

import ctypes
import os
import sys
from pathlib import Path

import webview
from webview.window import FixPoint

from atalho import Atalho

# Pasta onde está este arquivo. Também funciona dentro do .exe do PyInstaller,
# que define __file__ apontando para a pasta temporária com os arquivos extraídos.
PASTA_BASE = Path(__file__).resolve().parent

# Porta fixa: o localStorage pertence à "origem" (http://127.0.0.1:PORTA).
# Com porta aleatória, cada execução teria uma origem nova e perderia os dados.
PORTA_HTTP = 42017

# Ícone da janela (barra de tarefas e Alt+Tab): traço grosso, legível até em 16 px. Precisa ser
# um .ico; no .exe do PyInstaller o arquivo vem junto por --add-data (ver "Build" no CLAUDE.md).
# O ícone do próprio .exe / área de trabalho é outro (icone.ico, mais detalhado), passado ao
# PyInstaller por --icon.
ICONE = PASTA_BASE / "icone-barra.ico"

# Onde o WebView2 guarda o perfil (inclui o localStorage).
PASTA_DADOS = Path(os.environ.get("APPDATA", PASTA_BASE)) / "Numdex"

# Atalho global usado até o JS aplicar o que o usuário escolheu em ⚙.
ATALHO_PADRAO = "Ctrl+Alt+Space"

# Cada metade (face) tem 300x500; a janela ganha 30 px de margem em volta
# (espaço para a sombra e para a dobradiça, que sai um pouco da face).
LARGURA_FECHADA = 360
LARGURA_ABERTA = 660
ALTURA_JANELA = 560


class RECT(ctypes.Structure):
    _fields_ = [
        ("left", ctypes.c_long),
        ("top", ctypes.c_long),
        ("right", ctypes.c_long),
        ("bottom", ctypes.c_long),
    ]


class MARGENS(ctypes.Structure):
    """Estrutura MARGINS da API do Windows (usada pelo DWM)."""

    _fields_ = [
        ("esquerda", ctypes.c_int),
        ("direita", ctypes.c_int),
        ("topo", ctypes.c_int),
        ("base", ctypes.c_int),
    ]


def ativar_transparencia():
    """Deixa o fundo da janela realmente transparente (só a "concha" aparece).

    Por que isto é necessário: o pywebview deixa o fundo do WebView2 transparente,
    mas a janela do Windows por trás continua pintada de cinza. A solução é o
    "vidro" do DWM: pintamos a janela de preto e estendemos o vidro por toda a
    área. O DWM trata o preto como transparente, e a janela continua recebendo
    cliques (a alternativa TransparencyKey deixa os cliques atravessarem até a
    própria concha, o que quebra o app).

    Consequência: a área transparente CAPTURA cliques. Por isso a janela do SO
    deve ter só o tamanho do que está desenhado (técnica do "palco").
    """
    import time

    import clr  # noqa: F401  (ativa o pythonnet, que o pywebview já usa no Windows)
    from System import Action
    from System.Drawing import Color
    from webview.platforms.winforms import BrowserView

    # A janela é criada em outra thread: espera ela aparecer (até ~5 s).
    for _ in range(50):
        if BrowserView.instances:
            break
        time.sleep(0.1)
    else:
        print("aviso: janela nao encontrada, transparencia nao aplicada")
        return

    form = list(BrowserView.instances.values())[0]

    def configurar():
        form.BackColor = Color.Black
        margens = MARGENS(-1, -1, -1, -1)  # -1 = vidro em toda a janela
        ctypes.windll.dwmapi.DwmExtendFrameIntoClientArea(
            ctypes.c_void_p(form.Handle.ToInt64()), ctypes.byref(margens)
        )

    # Controles do WinForms só podem ser alterados na thread da interface.
    form.Invoke(Action(configurar))


def focar_janela():
    """Traz a janela para a frente e dá a ela o foco do teclado (para digitar na calculadora)."""
    from System import Action
    from webview.platforms.winforms import BrowserView

    if not BrowserView.instances:
        return
    form = list(BrowserView.instances.values())[0]
    form.Invoke(Action(lambda: form.Activate()))


def definir_nivel_memoria(nivel):
    """Pede ao WebView2 para usar menos RAM ("baixo") ou voltar ao normal ("normal").

    É a API oficial da Microsoft para WebViews inativos (CoreWebView2.MemoryUsageTargetLevel):
    o navegador devolve ao Windows a memória que não está em uso (pode ir para o arquivo de
    paginação). A janela continua visível e o JavaScript continua rodando. Ela NÃO volta ao
    normal sozinha: quem pediu "baixo" precisa pedir "normal" quando o app voltar a ser usado.
    Devolve True se o pedido foi aplicado.
    """
    from System import Action
    from Microsoft.Web.WebView2.Core import CoreWebView2MemoryUsageTargetLevel as Nivel
    from webview.platforms.winforms import BrowserView

    if not BrowserView.instances:
        return False
    form = list(BrowserView.instances.values())[0]
    aplicado = []

    def aplicar():
        nucleo = form.webview.CoreWebView2   # None até o WebView2 terminar de iniciar
        if nucleo is None:
            return
        nucleo.MemoryUsageTargetLevel = Nivel.Low if nivel == "baixo" else Nivel.Normal
        aplicado.append(True)

    try:
        form.Invoke(Action(aplicar))   # o WebView2 só aceita chamadas da thread da interface
    except Exception:
        return False   # é só uma otimização (ex.: runtime do WebView2 antigo): o app segue normal
    return bool(aplicado)


def preparar_janela(janela, largura, modo_dev):
    """Roda uma vez, numa thread, logo depois que a janela existe."""
    ativar_transparencia()
    # Ao criar a janela, o pywebview desconta o tamanho de uma moldura que não
    # existe (frameless) e a janela nasce menor (ex.: 344x481 em vez de 360x520).
    # Pedir o tamanho de novo corrige.
    janela.resize(largura, ALTURA_JANELA)
    if modo_dev:
        # Só para desenvolvimento (--modo=aberta): força o estado visual da página.
        janela.events.loaded.wait(10)
        janela.evaluate_js(f"document.getElementById('dex').dataset.modo = '{modo_dev}'")


def obter_area_util():
    """Área da tela principal sem a barra de tarefas, em pixels."""
    SPI_GETWORKAREA = 0x0030
    ret = RECT()
    ctypes.windll.user32.SystemParametersInfoW(SPI_GETWORKAREA, 0, ctypes.byref(ret), 0)
    return {
        "x": ret.left,
        "y": ret.top,
        "largura": ret.right - ret.left,
        "altura": ret.bottom - ret.top,
    }


# Tradução de "lado fixo" (como o JS pede) para o FixPoint do pywebview:
# o ponto fixo é o canto que NÃO se mexe quando a janela muda de tamanho.
PONTOS_FIXOS = {
    "esquerda": FixPoint.NORTH | FixPoint.WEST,  # cresce para a direita/baixo
    "direita": FixPoint.NORTH | FixPoint.EAST,   # cresce para a esquerda
}


class Api:
    """Métodos chamáveis pelo JS: `await window.pywebview.api.metodo(...)`.

    A janela fica em `self._janela` (com underline): o pywebview tenta expor e
    serializar atributos públicos, e o objeto da janela não é serializável.
    """

    def __init__(self):
        self._janela = None
        self._atalho = None

    def definir_janela(self, janela):
        self._janela = janela

    def definir_atalho_global(self, atalho):
        self._atalho = atalho

    def definir_atalho(self, combinacao):
        """Troca o atalho global. True = registrado; False = combinação ocupada ou inválida."""
        return bool(self._atalho and self._atalho.registrar(combinacao))

    def focar(self):
        focar_janela()

    def memoria(self, nivel):
        """'baixo' ou 'normal' (ver definir_nivel_memoria)."""
        return definir_nivel_memoria(nivel)

    def redimensionar(self, largura, altura, fixo="esquerda"):
        ponto = PONTOS_FIXOS.get(fixo, PONTOS_FIXOS["esquerda"])
        self._janela.resize(int(largura), int(altura), fix_point=ponto)
        return self.posicao()

    def mover(self, x, y):
        self._janela.move(int(x), int(y))
        return self.posicao()

    def mover_e_redimensionar(self, x, y, largura, altura):
        """As duas operações em sequência, para a janela "pular" o mínimo possível."""
        self._janela.move(int(x), int(y))
        self._janela.resize(int(largura), int(altura))
        return self.posicao()

    def posicao(self):
        j = self._janela
        return {"x": j.x, "y": j.y, "largura": j.width, "altura": j.height}

    def area_util(self):
        return obter_area_util()

    def sair(self):
        self._janela.destroy()


def definir_id_do_app():
    """Dá ao processo uma identidade própria na barra de tarefas.

    Sem isso o Windows agrupa a janela sob o "python.exe" e mostra o ícone do Python no lugar
    do nosso (mesmo com o ícone da janela certo). Precisa rodar antes de criar a janela.
    """
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("Numdex.Calculadora")
    except OSError:
        pass  # só afeta o ícone na barra de tarefas; o app funciona do mesmo jeito


def main():
    definir_id_do_app()
    modo_teste = "--teste" in sys.argv
    nome = "teste-janela.html" if modo_teste else "index.html"
    # Caminho absoluto + http_server=True: o pywebview serve a pasta web/ por HTTP
    # (ES modules não carregam via file://).
    pagina = str(PASTA_BASE / "web" / nome)

    # Opção de desenvolvimento: python app.py --modo=aberta  (ou --modo=fechada)
    modo_dev = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--modo=")), None)
    # O valor vai para um evaluate_js: só aceita os modos conhecidos (nada de texto livre no JS).
    if modo_dev not in ("aberta", "fechada"):
        modo_dev = None
    largura = LARGURA_ABERTA if modo_dev == "aberta" else LARGURA_FECHADA

    api = Api()
    janela = webview.create_window(
        "Numdex",
        url=pagina,
        js_api=api,
        width=largura,
        height=ALTURA_JANELA,
        frameless=True,
        easy_drag=False,  # só elementos com a classe pywebview-drag-region arrastam
        on_top=True,
        transparent=True,
        resizable=False,
        min_size=(10, 10),  # o padrão (200x100) impediria a janela de encolher até o tamanho da aba
    )
    api.definir_janela(janela)

    # Atalho global: ao apertar, o JS decide o que fazer (abrir, restaurar ou minimizar).
    def ao_acionar_atalho():
        janela.evaluate_js("window.numdex && numdex.alternar(); 0")

    atalho = Atalho(ao_acionar_atalho)
    atalho.iniciar()
    if not atalho.registrar(ATALHO_PADRAO):
        print(f"aviso: atalho {ATALHO_PADRAO} ocupado; escolha outro em CFG")
    api.definir_atalho_global(atalho)

    # Arrastar só quando o clique cai DIRETO numa região .pywebview-drag-region (as placas
    # vermelhas), e não em botões/telas dentro dela. Padrão do pywebview: False.
    webview.settings["DRAG_REGION_DIRECT_TARGET_ONLY"] = True

    PASTA_DADOS.mkdir(parents=True, exist_ok=True)
    webview.start(
        preparar_janela,  # roda numa thread depois que a janela é criada
        (janela, largura, modo_dev),
        http_server=True,
        http_port=PORTA_HTTP,
        private_mode=False,  # padrão é True e apagaria o localStorage
        storage_path=str(PASTA_DADOS),
        debug=modo_teste,  # no modo teste, F12 abre as DevTools
        icon=str(ICONE),   # o pywebview aceita .ico no Windows (a doc diz só GTK/QT, mas o WinForms usa)
    )


if __name__ == "__main__":
    main()
