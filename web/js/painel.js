// painel.js — a tela da ESQUERDA (verso da capa): modos HIST, SCI, TUTO, ANIM e CFG.
//
// Cada modo sabe desenhar um título e um corpo dentro do LCD escuro. O modo escolhido
// fica salvo (config.modoPainel). Ao trocar: flicker do LCD + o conteúdo desliza.

import { formatarExpressao, SINAL_IGUAL, TECLA_FRACAO, TECLA_X, textoDoItem } from "./calculo.js";
import { aoMudar, config, definir } from "./config.js";
import * as historico from "./historico.js";
import * as janela from "./janela.js";
import { forcarMovimento, movimentoForcado } from "./movimento.js";
import { apertarTecla, usarDoHistorico } from "./ui.js";

const lcd = document.querySelector(".lcd-painel");
const botoesModo = [...document.querySelectorAll(".bandeja .tecla-modo")];
const botaoSubir = document.querySelector('.painel-rolar[aria-label="Subir"]');
const botaoDescer = document.querySelector('.painel-rolar[aria-label="Descer"]');
const botaoLimpar = document.querySelector(".botao-amarelo");

const LINHAS_VISIVEIS = 6;

/** Cria um elemento com classe e texto (textContent: nunca interpreta HTML, é seguro). */
function criar(tag, classe, texto = "") {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.textContent = texto;
  return e;
}

// ---------------------------------------------------------------- estado do painel

const MODOS = ["HIST", "SCI", "TUTO", "ANIM", "CONFIG"];
const rotuloDoBotao = (b) => (b.textContent.trim() === "CFG" ? "CONFIG" : b.textContent.trim());

let modo = MODOS.includes(config().modoPainel) ? config().modoPainel : "HIST";
let selecao = 0;     // linha destacada (cursor) no modo atual
let aviso = "";      // mensagem curta no pé do menu de configurações
let atalhoOcupado = false;   // o atalho escolhido não pôde ser registrado (outro programa o usa)

/** main.js chama isto se o atalho salvo não pôde ser registrado ao iniciar. */
export function avisarAtalhoOcupado() {
  atalhoOcupado = true;
  if (modo === "CONFIG") desenhar();
}

// ---------------------------------------------------------------- modo HIST

function desenharHistorico() {
  const itens = historico.todos();
  selecao = Math.min(selecao, Math.max(0, itens.length - 1));

  const titulo = criar("div", "painel-titulo");
  titulo.append(criar("span", "", "HISTÓRICO"), criar("span", "", `${String(itens.length).padStart(2, "0")}/${historico.MAX_HISTORICO}`));

  const corpo = criar("div", "painel-corpo");
  if (itens.length === 0) {
    corpo.append(criar("p", "painel-vazio", "NENHUMA CONTA AINDA"));
    return [titulo, corpo];
  }

  // Janela de linhas: a lista "rola" para manter a seleção sempre à vista.
  const inicio = Math.min(Math.max(0, selecao - 2), Math.max(0, itens.length - LINHAS_VISIVEIS));
  const lista = criar("ul", "painel-lista");
  itens.slice(inicio, inicio + LINHAS_VISIVEIS).forEach((item, k) => {
    const indice = inicio + k;
    const linha = criar("li", indice === selecao ? "selecionado" : "");
    const valor = textoDoItem(item, config().exibicao);   // segue o botão DEC/FRAC (e mostra "x=…" nas equações)
    linha.append(criar("span", "conta", formatarExpressao(item.expressao)), criar("span", "valor", valor));
    linha.addEventListener("click", () => {
      selecao = indice;
      usarDoHistorico(item);   // manda o resultado para a calculadora
      desenhar();
    });
    lista.append(linha);
  });
  corpo.append(lista);
  return [titulo, corpo];
}

// ---------------------------------------------------------------- modo CONFIG

const OPCOES_AUTOMIN = [0, 30, 60, 300];
const NOMES_AUTOMIN = { 0: "NUNCA", 30: "30 S", 60: "1 MIN", 300: "5 MIN" };

const ATALHOS = [
  { valor: "Ctrl+Alt+Space", nome: "CTRL+ALT+ESPAÇO" },
  { valor: "Ctrl+Shift+Alt+C", nome: "CTRL+SHIFT+ALT+C" },
  { valor: "Ctrl+Shift+A", nome: "CTRL+SHIFT+A" },
  { valor: "Calculadora", nome: "TECLA CALC" },
];

const proximo = (lista, atual) => lista[(lista.indexOf(atual) + 1) % lista.length];

/** Cada linha do menu: um rótulo, o valor atual e o que acontece ao clicar (avança o valor). */
const linhasConfig = [
  {
    rotulo: "ABA LATERAL",
    valor: () => (config().abaAtiva ? "SIM" : "NÃO"),
    alternar: () => definir("abaAtiva", !config().abaAtiva),
  },
  {
    rotulo: "AUTO-MINIMIZAR",
    valor: () => NOMES_AUTOMIN[config().autoMin] ?? `${config().autoMin} S`,
    alternar: () => definir("autoMin", proximo(OPCOES_AUTOMIN, config().autoMin)),
  },
  {
    rotulo: "RESULTADO NA ABA",
    valor: () => (config().mostrarResultado ? "SIM" : "NÃO"),
    alternar: () => definir("mostrarResultado", !config().mostrarResultado),
  },
  {
    rotulo: "ATALHO",
    valor: () => ATALHOS.find((a) => a.valor === config().atalho)?.nome ?? config().atalho,
    alternar: async () => {
      const novo = proximo(ATALHOS.map((a) => a.valor), config().atalho);
      const funcionou = await janela.definirAtalho(novo);
      if (funcionou) {
        atalhoOcupado = false;
        definir("atalho", novo);
      } else {
        mostrarAviso("ATALHO OCUPADO");   // o antigo continua valendo
      }
    },
  },
  {
    rotulo: "ANIMAÇÕES",
    valor: () => (movimentoForcado() ? "SEMPRE" : "SISTEMA"),
    alternar: () => forcarMovimento(!movimentoForcado()),
  },
  {
    // Parado, o app pede ao WebView2 para usar menos RAM (memoria.js). Só tem efeito no desktop.
    rotulo: "ECONOMIA DE RAM",
    soDesktop: true,
    valor: () => (config().economiaRam ? "SIM" : "NÃO"),
    alternar: () => definir("economiaRam", !config().economiaRam),
  },
  {
    // Dois cliques de propósito: o primeiro pede confirmação (3 s), o segundo fecha o app.
    // Só existe no app de desktop: no navegador (demo) não há janela para fechar.
    rotulo: "SAIR",
    soDesktop: true,
    valor: () => (confirmandoSair ? "CONFIRMA?" : "FECHAR"),
    alternar: async () => {
      if (confirmandoSair) return janela.sair();
      confirmandoSair = true;
      clearTimeout(temporizadorSair);
      temporizadorSair = setTimeout(() => {
        confirmandoSair = false;
        desenhar();
      }, 3000);
    },
  },
];

/** As linhas que aparecem agora (ver `soDesktop`: avaliado a cada desenho, pois o pywebview chega depois da página). */
const linhasVisiveis = () => linhasConfig.filter((l) => !l.soDesktop || janela.ehDesktop());

let confirmandoSair = false;
let temporizadorSair = 0;

let temporizadorAviso = 0;
function mostrarAviso(texto) {
  aviso = texto;
  desenhar();
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => {
    aviso = "";
    desenhar();
  }, 2500);
}

function desenharConfig() {
  const linhas = linhasVisiveis();
  selecao = Math.min(selecao, linhas.length - 1);

  const titulo = criar("div", "painel-titulo");
  titulo.append(criar("span", "", "CONFIGURAÇÕES"));

  // Janela de linhas (igual ao histórico): com mais linhas do que cabem, a lista "rola" com a seleção.
  const inicio = Math.min(Math.max(0, selecao - 2), Math.max(0, linhas.length - LINHAS_VISIVEIS));
  const lista = criar("ul", "painel-lista");
  linhas.slice(inicio, inicio + LINHAS_VISIVEIS).forEach((linha, k) => {
    const indice = inicio + k;
    const li = criar("li", indice === selecao ? "selecionado" : "");
    li.append(criar("span", "conta", linha.rotulo), criar("span", "valor", linha.valor()));
    li.addEventListener("click", async () => {
      selecao = indice;
      await linha.alternar();
      desenhar();
    });
    lista.append(li);
  });

  const corpo = criar("div", "painel-corpo");
  corpo.append(lista, criar("p", "painel-aviso", aviso || (atalhoOcupado ? "ATALHO OCUPADO" : "")));
  return [titulo, corpo];
}

// ---------------------------------------------------------------- modo SCI

// INV troca algumas teclas pela operação inversa (como o SHIFT das calculadoras) e desliga
// sozinho depois de uma tecla. Não fica salvo: ao reabrir o app começa desligado.
let inversa = false;

/**
 * Teclas da grade (4 por linha; a última fileira tem 5, as `estreita`). Cada uma tem o rótulo e
 * a tecla que manda para a calculadora (`tecla`), ou uma ação própria do painel (`acao`).
 * `inv` = a versão com INV ligado.
 */
const TECLAS_SCI = [
  { acao: "angulo" }, { acao: "inv" }, { rotulo: "π", tecla: "π" }, { rotulo: "e", tecla: "e" },
  { rotulo: "sin", tecla: "sin(", inv: { rotulo: "sin⁻¹", tecla: "sin⁻¹(" } },
  { rotulo: "cos", tecla: "cos(", inv: { rotulo: "cos⁻¹", tecla: "cos⁻¹(" } },
  { rotulo: "tan", tecla: "tan(", inv: { rotulo: "tan⁻¹", tecla: "tan⁻¹(" } },
  { rotulo: "√", tecla: "√(" },
  { rotulo: "log", tecla: "log(", inv: { rotulo: "10ˣ", tecla: "10^(" } },
  { rotulo: "ln", tecla: "ln(", inv: { rotulo: "eˣ", tecla: "e^(" } },
  { rotulo: "xʸ", tecla: "^" },
  { rotulo: "x²", tecla: "²" },
  { rotulo: "n!", tecla: "!" },
  { rotulo: "1/x", tecla: "⁻¹" },
  { rotulo: "(", tecla: "(" },
  { rotulo: ")", tecla: ")" },
  // Equações e frações empilhadas: x, a/b, o = da equação e as setas que movem o cursor
  { rotulo: "x", tecla: TECLA_X, estreita: true },
  { rotulo: "a/b", tecla: TECLA_FRACAO, estreita: true },
  { rotulo: "=", tecla: SINAL_IGUAL, estreita: true },
  { rotulo: "←", tecla: "←", estreita: true },
  { rotulo: "→", tecla: "→", estreita: true },
];

function desenharSci() {
  const titulo = criar("div", "painel-titulo");
  titulo.append(criar("span", "", "CIENTÍFICA"), criar("span", "", config().angulo));

  const grade = criar("div", "sci-grade");
  for (const t of TECLAS_SCI) {
    let botao;
    if (t.acao === "angulo") {
      // DEG/RAD: o rótulo mostra o modo atual; clicar troca (fica salvo em config.angulo)
      botao = criar("button", "sci-tecla sci-acao", config().angulo);
      botao.setAttribute("aria-label", config().angulo === "DEG" ? "Ângulos em graus; mudar para radianos" : "Ângulos em radianos; mudar para graus");
      botao.addEventListener("click", () => {
        definir("angulo", config().angulo === "DEG" ? "RAD" : "DEG");
        desenhar();
      });
    } else if (t.acao === "inv") {
      botao = criar("button", "sci-tecla sci-acao" + (inversa ? " ligada" : ""), "INV");
      botao.setAttribute("aria-pressed", String(inversa));
      botao.addEventListener("click", () => {
        inversa = !inversa;
        desenhar();
      });
    } else {
      const atual = inversa && t.inv ? t.inv : t;
      botao = criar("button", "sci-tecla" + (t.estreita ? " estreita" : ""), atual.rotulo);
      if (t.rotulo === "=") botao.setAttribute("aria-label", "Sinal de igual da equação");
      botao.addEventListener("click", () => {
        apertarTecla(atual.tecla);
        if (inversa && t.inv) {   // INV vale para uma tecla só
          inversa = false;
          desenhar();
        }
      });
    }
    grade.append(botao);
  }

  const corpo = criar("div", "painel-corpo");
  corpo.append(grade);
  return [titulo, corpo];
}

// ---------------------------------------------------------------- modos ainda não feitos

const NOMES_PROVISORIOS = { TUTO: "TUTORIAL", ANIM: "ANIMAÇÃO" };

function desenharEmBreve() {
  const titulo = criar("div", "painel-titulo");
  titulo.append(criar("span", "", NOMES_PROVISORIOS[modo]));
  const corpo = criar("div", "painel-corpo");
  corpo.append(criar("p", "painel-vazio", "EM BREVE"));
  return [titulo, corpo];
}

// ---------------------------------------------------------------- desenho e troca de modo

function desenhar() {
  const [titulo, corpo] =
    modo === "HIST" ? desenharHistorico()
    : modo === "CONFIG" ? desenharConfig()
    : modo === "SCI" ? desenharSci()
    : desenharEmBreve();
  lcd.replaceChildren(titulo, corpo);
  botoesModo.forEach((b) => b.classList.toggle("ativa", rotuloDoBotao(b) === modo));
}

function trocarModo(novo) {
  if (novo === modo) return;
  modo = novo;
  selecao = 0;
  aviso = "";
  definir("modoPainel", novo);
  desenhar();
  // Reinicia a animação de troca (flicker do LCD + slide do conteúdo) mesmo em cliques seguidos.
  lcd.classList.remove("trocando");
  void lcd.offsetWidth;   // força o navegador a "perceber" a remoção antes de readicionar
  lcd.classList.add("trocando");
}

lcd.addEventListener("animationend", (e) => {
  if (e.target === lcd) lcd.classList.remove("trocando");
});

for (const botao of botoesModo) {
  botao.addEventListener("click", () => trocarModo(rotuloDoBotao(botao)));
}

function mover(delta) {
  const total = modo === "HIST" ? historico.todos().length : modo === "CONFIG" ? linhasVisiveis().length : 0;
  if (total === 0) return;
  selecao = Math.min(Math.max(0, selecao + delta), total - 1);
  desenhar();
}

botaoSubir.addEventListener("click", () => mover(-1));
botaoDescer.addEventListener("click", () => mover(1));

// O botão amarelo limpa o histórico (só faz sentido no modo HIST).
botaoLimpar.addEventListener("click", () => {
  if (modo === "HIST") historico.limpar();
});

historico.aoMudar(() => {
  if (modo === "HIST") desenhar();
});

// O botão DEC/FRAC da calculadora também muda como o histórico mostra os resultados.
aoMudar((chave) => {
  if (chave === "exibicao" && modo === "HIST") desenhar();
});

desenhar();
