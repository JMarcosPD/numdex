"""Atalho global do Numdex (Win32 RegisterHotKey via ctypes).

Por que numa thread própria? O Windows entrega o aviso "a combinação foi apertada"
(WM_HOTKEY) na fila de mensagens da thread que chamou RegisterHotKey, e essa thread
precisa ficar num laço GetMessageW lendo a fila. Por isso o RegisterHotKey roda
NA MESMA thread do laço. Quem quiser trocar o atalho (a janela de configurações)
manda um pedido para essa thread e espera a resposta.

Não usa hook de teclado: o Windows só avisa quando a combinação exata é apertada.
"""

import ctypes
import threading
from ctypes import wintypes

user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32

# Prototipos: sem eles o ctypes assume "int" de 32 bits e corta ponteiros/handles.
user32.GetMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT]
user32.PeekMessageW.argtypes = [ctypes.POINTER(wintypes.MSG), wintypes.HWND, wintypes.UINT, wintypes.UINT, wintypes.UINT]
user32.PostThreadMessageW.argtypes = [wintypes.DWORD, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
user32.RegisterHotKey.argtypes = [wintypes.HWND, ctypes.c_int, wintypes.UINT, wintypes.UINT]
user32.UnregisterHotKey.argtypes = [wintypes.HWND, ctypes.c_int]

WM_HOTKEY = 0x0312
WM_USER = 0x0400
WM_REGISTRAR = WM_USER + 1   # pedido: "troque o atalho"
WM_PARAR = WM_USER + 2       # pedido: "encerre o laço"
PM_NOREMOVE = 0x0000

MOD_ALT, MOD_CONTROL, MOD_SHIFT, MOD_WIN = 0x1, 0x2, 0x4, 0x8
MOD_NOREPEAT = 0x4000   # segurar a combinação não dispara várias vezes

VK_LAUNCH_APP2 = 0xB7   # a tecla "Calculadora" de muitos teclados

ID_ATALHO = 1

MODIFICADORES = {
    "ctrl": MOD_CONTROL, "control": MOD_CONTROL,
    "alt": MOD_ALT,
    "shift": MOD_SHIFT,
    "win": MOD_WIN,
}

TECLAS_NOMEADAS = {
    "space": 0x20, "espaco": 0x20, "espaço": 0x20,
    "calculadora": VK_LAUNCH_APP2, "calc": VK_LAUNCH_APP2,
    "enter": 0x0D, "tab": 0x09,
}


def interpretar(combinacao):
    """"Ctrl+Alt+Space" -> (modificadores, código_da_tecla). Levanta ValueError se não entender."""
    partes = [p.strip().lower() for p in combinacao.split("+") if p.strip()]
    if not partes:
        raise ValueError("combinação vazia")

    *mods, tecla = partes
    modificadores = 0
    for m in mods:
        if m not in MODIFICADORES:
            raise ValueError(f"modificador desconhecido: {m}")
        modificadores |= MODIFICADORES[m]

    if tecla in TECLAS_NOMEADAS:
        codigo = TECLAS_NOMEADAS[tecla]
    elif len(tecla) == 1 and tecla.isalnum() and tecla.isascii():
        codigo = ord(tecla.upper())   # A-Z e 0-9: o código virtual é o próprio caractere
    elif tecla.startswith("f") and tecla[1:].isdigit() and 1 <= int(tecla[1:]) <= 24:
        codigo = 0x70 + int(tecla[1:]) - 1   # F1 = 0x70
    else:
        raise ValueError(f"tecla desconhecida: {tecla}")

    # A tecla Calculadora funciona sozinha; as demais exigem ao menos um modificador
    # (senão "A" sozinho viraria atalho global e roubaria a digitação do sistema inteiro).
    if modificadores == 0 and codigo != VK_LAUNCH_APP2:
        raise ValueError("use ao menos um modificador (Ctrl, Alt, Shift ou Win)")
    return modificadores, codigo


class Atalho:
    """Mantém UM atalho global registrado e chama `ao_acionar()` quando ele é apertado."""

    def __init__(self, ao_acionar):
        self._ao_acionar = ao_acionar
        self._thread = None
        self._id_thread = 0
        self._pronto = threading.Event()
        self._pedido = None        # (combinacao, evento, caixa_de_resposta)
        self._trava = threading.Lock()
        self._atual = None         # (modificadores, código) registrado agora

    def iniciar(self):
        self._thread = threading.Thread(target=self._laco, name="atalho-global", daemon=True)
        self._thread.start()
        self._pronto.wait(5)

    def registrar(self, combinacao):
        """Troca o atalho. Devolve True se registrou e False se a combinação está ocupada/inválida."""
        if not self._pronto.is_set():
            return False
        with self._trava:
            evento = threading.Event()
            resposta = []
            self._pedido = (combinacao, evento, resposta)
            user32.PostThreadMessageW(self._id_thread, WM_REGISTRAR, 0, 0)
            evento.wait(5)
            return bool(resposta and resposta[0])

    def parar(self):
        if self._pronto.is_set():
            user32.PostThreadMessageW(self._id_thread, WM_PARAR, 0, 0)

    # ---- tudo abaixo roda na thread do atalho ----

    def _laco(self):
        self._id_thread = kernel32.GetCurrentThreadId()
        # Chamar PeekMessage uma vez cria a fila de mensagens desta thread
        # (sem isso, PostThreadMessage poderia falhar nos primeiros instantes).
        msg = wintypes.MSG()
        user32.PeekMessageW(ctypes.byref(msg), None, WM_USER, WM_USER, PM_NOREMOVE)
        self._pronto.set()

        while user32.GetMessageW(ctypes.byref(msg), None, 0, 0) > 0:
            if msg.message == WM_HOTKEY:
                try:
                    self._ao_acionar()
                except Exception as erro:  # um erro no JS não pode derrubar o laço
                    print("aviso: falha ao tratar o atalho:", erro)
            elif msg.message == WM_REGISTRAR:
                self._tratar_pedido()
            elif msg.message == WM_PARAR:
                break

        user32.UnregisterHotKey(None, ID_ATALHO)

    def _tratar_pedido(self):
        combinacao, evento, resposta = self._pedido
        try:
            nova = interpretar(combinacao)
        except ValueError:
            resposta.append(False)
            evento.set()
            return

        anterior = self._atual
        user32.UnregisterHotKey(None, ID_ATALHO)
        if user32.RegisterHotKey(None, ID_ATALHO, nova[0] | MOD_NOREPEAT, nova[1]):
            self._atual = nova
            resposta.append(True)
        else:
            # Ocupada por outro programa: devolve o atalho antigo, que continua valendo.
            if anterior:
                user32.RegisterHotKey(None, ID_ATALHO, anterior[0] | MOD_NOREPEAT, anterior[1])
            resposta.append(False)
        evento.set()
