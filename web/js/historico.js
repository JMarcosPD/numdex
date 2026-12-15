// historico.js — histórico das últimas contas e a "última conta" (localStorage).
// Cada item (formato de máquina; quem desenha formata):
//   { expressao: "1÷3+1÷6", valor: "0.5", fracao: "1/2", continuar: "1/2" }
// Equação: o mesmo, mais { equacao: true, raizes: [{ decimal, fracao, continuar }, ...] } (1 ou 2 raízes).

import { avaliar } from "./calculo.js";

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

/**
 * Aceita o formato atual e o antigo (v1: { conta: "1 ÷ 3", valor: "⅓ já formatado", continuar }).
 * Item antigo é refeito a partir de `continuar` (a forma exata). Item estragado vira null.
 */
function normalizar(i) {
  if (!i || typeof i.continuar !== "string") return null;
  if (typeof i.expressao === "string" && typeof i.valor === "string") {
    const item = { expressao: i.expressao, valor: i.valor, fracao: typeof i.fracao === "string" ? i.fracao : null, continuar: i.continuar };
    // Equação (x): guarda também as raízes; só vale se vierem no formato certo.
    const raizesBoas = Array.isArray(i.raizes) && i.raizes.length >= 1 && i.raizes.length <= 2
      && i.raizes.every((r) => r && typeof r.decimal === "string" && typeof r.continuar === "string");
    if (i.equacao === true && raizesBoas) {
      Object.assign(item, { equacao: true, raizes: i.raizes.map((r) => ({ decimal: r.decimal, fracao: typeof r.fracao === "string" ? r.fracao : null, continuar: r.continuar })) });
    }
    return item;
  }
  if (typeof i.conta !== "string") return null;
  const r = avaliar(i.continuar);
  if (r.erro) return null;
  return { expressao: i.conta.replace(/ /g, ""), valor: r.decimal, fracao: r.fracao, continuar: r.continuar };
}

let itens = ler(CHAVE_HISTORICO, []);
itens = Array.isArray(itens) ? itens.map(normalizar).filter(Boolean).slice(0, MAXIMO) : [];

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
