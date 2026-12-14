// historico.js — histórico das últimas contas e a "última conta" (localStorage).
// Cada item: { conta: "1 ÷ 3 + 1 ÷ 6", valor: "½", continuar: "1/2" }

const CHAVE_HISTORICO = "numdex.historico";
const CHAVE_CONTA = "numdex.conta";
const MAXIMO = 20;

function ler(chave, padrao) {
  try {
    const valor = JSON.parse(localStorage.getItem(chave));
    return valor ?? padrao;
  } catch {
    return padrao;
  }
}

function gravar(chave, valor) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch {
    // sem localStorage: segue só em memória
  }
}

const itemValido = (i) =>
  i && typeof i.conta === "string" && typeof i.valor === "string" && typeof i.continuar === "string";

let itens = ler(CHAVE_HISTORICO, []);
itens = Array.isArray(itens) ? itens.filter(itemValido).slice(0, MAXIMO) : [];

const ouvintes = [];
const avisar = () => ouvintes.forEach((f) => f());

export const MAX_HISTORICO = MAXIMO;
export const todos = () => itens;
export const ultimo = () => itens[0] ?? null;
export const aoMudar = (f) => ouvintes.push(f);

/** Guarda a conta mais recente no topo (a mais velha cai fora depois de 20). */
export function adicionar(item) {
  itens = [item, ...itens].slice(0, MAXIMO);
  gravar(CHAVE_HISTORICO, itens);
  avisar();
}

export function limpar() {
  itens = [];
  gravar(CHAVE_HISTORICO, itens);
  avisar();
}

// ---- Última conta: ao reabrir o app, a calculadora continua de onde parou ----

export const lerConta = () => ler(CHAVE_CONTA, null);
export const salvarConta = (estado) => gravar(CHAVE_CONTA, estado);
