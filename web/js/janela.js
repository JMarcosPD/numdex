// janela.js — ÚNICO arquivo que fala com o pywebview (window.pywebview.api).
//
// No navegador (Live Server / GitHub Pages) `window.pywebview` não existe, então
// todas as funções aqui viram "no-ops" (não fazem nada) e o resto do código não
// precisa saber onde está rodando.

// Mesmos valores de app.py (LARGURA_FECHADA / LARGURA_ABERTA / ALTURA_JANELA).
// Se mudar lá, mude aqui.
const LARGURA_FECHADA = 360;
const LARGURA_ABERTA = 660;
const ALTURA_JANELA = 560;

const api = () => window.pywebview?.api;

/** Cresce a janela para a ESQUERDA (a borda direita fica parada). */
export async function crescerParaAberta() {
  const a = api();
  if (!a) return;

  const delta = LARGURA_ABERTA - LARGURA_FECHADA;
  const [pos, area] = await Promise.all([a.posicao(), a.area_util()]);

  // Perto da borda esquerda da tela não há espaço para crescer (x ficaria negativo):
  // primeiro empurramos a janela para a direita.
  if (pos.x - delta < area.x) {
    await a.mover(area.x + delta, pos.y);
  }
  await a.redimensionar(LARGURA_ABERTA, ALTURA_JANELA, "direita");
}

/** Volta ao tamanho da capa fechada, também com a borda direita parada. */
export async function encolherParaFechada() {
  const a = api();
  if (!a) return;
  await a.redimensionar(LARGURA_FECHADA, ALTURA_JANELA, "direita");
}

/**
 * Registra o atalho global (ver atalho.py). Devolve true se deu certo e false se a
 * combinação já está ocupada por outro programa. No navegador não há atalho global.
 */
export async function definirAtalho(combinacao) {
  const a = api();
  if (!a) return true;
  return a.definir_atalho(combinacao);
}

// ---------------------------------------------------------------- geometria (aba lateral)

/** Janela do SO no modo aba: a pílula tem 14x70; a janela tem uma folguinha em volta. */
export const ABA = { largura: 24, altura: 84, pilulaTopo: 7 };

export const ehDesktop = () => Boolean(api());

/**
 * Onde está a janela e qual é a área útil da tela (sem a barra de tarefas).
 * No navegador, a "janela" e a "tela" são a própria página: assim a mesma conta
 * funciona nos dois mundos (e dá para testar a animação da aba na demo web).
 */
export async function geometria() {
  const a = api();
  if (!a) {
    const pagina = { x: 0, y: 0, largura: window.innerWidth, altura: window.innerHeight };
    return { janela: { ...pagina }, area: { ...pagina } };
  }
  const [janela, area] = await Promise.all([a.posicao(), a.area_util()]);
  return { janela, area };
}

/** Move e redimensiona a janela de uma vez. Devolve onde ela ficou. */
export async function definirRetangulo(x, y, largura, altura) {
  const a = api();
  if (!a) return { x: 0, y: 0, largura: window.innerWidth, altura: window.innerHeight };
  return a.mover_e_redimensionar(x, y, largura, altura);
}

/**
 * Igual a definirRetangulo, mas chama `ajustar()` NO MESMO QUADRO em que a página passa a
 * enxergar o novo tamanho da janela.
 *
 * Por que isso importa? Quando a janela do SO muda de tamanho/posição, as coordenadas do que
 * está dentro dela (a concha, a pílula) deixam de valer. Se o JS só corrigir isso "depois que
 * o tamanho chegou" (polling), a tela mostra 2 ou 3 quadros com tudo no lugar errado (um piscar).
 * O evento `resize` roda ANTES de o navegador desenhar o quadro, então o que `ajustar` mudar
 * já aparece certo no primeiro quadro com o tamanho novo.
 */
export async function definirRetanguloAjustando(x, y, largura, altura, ajustar) {
  const a = api();
  if (!a) {
    ajustar();
    return definirRetangulo(x, y, largura, altura);
  }

  let feito = false;
  const rodar = () => {
    if (feito) return;
    feito = true;
    window.removeEventListener("resize", aoRedimensionar);
    ajustar();
  };
  const aoRedimensionar = () => {
    if (Math.abs(window.innerWidth - largura) <= 2 && Math.abs(window.innerHeight - altura) <= 2) rodar();
  };
  window.addEventListener("resize", aoRedimensionar);

  const nova = await a.mover_e_redimensionar(x, y, largura, altura);
  await esperarTamanho(largura, altura);
  rodar();   // rede de segurança: se o tamanho não mudou, não haverá evento `resize`
  return nova;
}

export async function mover(x, y) {
  const a = api();
  if (a) await a.mover(x, y);
}

/** Largura da janela da aba (cresce para a direita, a borda esquerda fica parada). */
export async function redimensionarAba(largura) {
  const a = api();
  if (a) await a.redimensionar(largura, ABA.altura, "esquerda");
}

/** Espera o navegador "enxergar" o novo tamanho da janela (o resize do SO é assíncrono). */
export async function esperarTamanho(largura, altura) {
  if (!api()) return;
  for (let i = 0; i < 40; i++) {
    if (Math.abs(window.innerWidth - largura) <= 2 && Math.abs(window.innerHeight - altura) <= 2) break;
    await new Promise((r) => setTimeout(r, 15));
  }
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

/** Roda a função quando o pywebview estiver pronto (no navegador nunca roda: não há o que preparar). */
export function quandoPronto(funcao) {
  if (api()) funcao();
  else window.addEventListener("pywebviewready", funcao, { once: true });
}

/** Fecha o app (o pywebview destrói a janela e o processo termina). No navegador não há o que fechar. */
export async function sair() {
  const a = api();
  if (!a) return;
  try {
    await a.sair();
  } catch {
    // a janela some antes de a resposta chegar: é o esperado
  }
}

/**
 * Pede ao WebView2 menos memória ("baixo") ou o normal ("normal"); ver memoria.js.
 * Devolve true se o pedido foi aplicado (false no navegador, ou se o WebView2 ainda não iniciou).
 */
export async function memoria(nivel) {
  const a = api();
  if (!a) return false;
  try {
    return Boolean(await a.memoria(nivel));
  } catch {
    return false;   // é só uma otimização: se falhar, o app segue normal
  }
}

/** Traz a janela para a frente e dá foco a ela (depois de chamada pelo atalho global). */
export async function focar() {
  const a = api();
  if (a) await a.focar();
}
