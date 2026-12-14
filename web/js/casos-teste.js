// casos-teste.js — os casos de teste de calculo.js. Usados por testes.html (navegador)
// e também dá para rodar no Node. Cada caso: [descrição, função que devolve o valor, esperado].

import { avaliar, aplicarTecla, estadoInicial } from "./calculo.js";

/** Aperta várias teclas em sequência ("1 + 2 =" -> ["1","+","2","="]) e devolve o estado final. */
export function digitar(teclas) {
  return teclas.reduce(aplicarTecla, estadoInicial());
}

const texto = (expressao) => avaliar(expressao).texto;

export const casos = [
  // --- frações exatas
  ["1/3 + 1/6 = ½", () => texto("1÷3+1÷6"), "½"],
  ["1/2 + 1/2 = 1", () => texto("1÷2+1÷2"), "1"],
  ["3/4 -> ¾", () => texto("3÷4"), "¾"],
  ["1/4 -> ¼", () => texto("1÷4"), "¼"],
  ["1/2 × 5/3 = 5/6", () => texto("1÷2×5÷3"), "5/6"],
  ["1/3 fica exato (1/3)", () => texto("1÷3"), "1/3"],
  ["fração negativa: 1/2 − 1 = -½", () => texto("1÷2−1"), "-½"],
  ["2 ÷ 3 = 2/3", () => texto("2÷3"), "2/3"],
  ["indicador FRAC acende em ½", () => avaliar("1÷2").fracao, true],
  ["indicador FRAC apagado em inteiro", () => avaliar("4÷2").fracao, false],

  // --- decimais
  ["0.1 + 0.2 = 0.3 (exato)", () => texto("0.1+0.2"), "0.3"],
  ["vírgula decimal: 0,5 + 0,25 = 0.75", () => texto("0,5+0,25"), "0.75"],
  ["0.5 digitado como decimal fica 0.5", () => texto("0.5"), "0.5"],

  // --- operações e precedência
  ["2 + 3 × 4 = 14", () => texto("2+3×4"), "14"],
  ["(2 + 3) × 4 = 20", () => texto("(2+3)×4"), "20"],
  ["parêntese esquecido: (1+2 = 3", () => texto("(1+2"), "3"],
  ["menos unário: −5 + 2 = -3", () => texto("−5+2"), "-3"],
  ["10 ÷ 4 = 5/2", () => texto("10÷4"), "5/2"],

  // --- erros
  ["divisão por zero é erro", () => avaliar("1÷0").erro, true],
  ["conta incompleta é erro", () => avaliar("5+").erro, true],
  ["lixo é erro", () => avaliar("abc(").erro, true],
  ["import() é bloqueado", () => avaliar("import(1)").erro, true],

  // --- teclas (aplicarTecla)
  ["1 + 2 = -> 3", () => digitar(["1", "+", "2", "="]).resultado, "3"],
  ["digitar 1 ÷ 3 + 1 ÷ 6 = -> ½", () => digitar(["1", "÷", "3", "+", "1", "÷", "6", "="]).resultado, "½"],
  ["resultado ao vivo mostra o número digitado", () => digitar(["1", "2", "+", "3"]).resultado, "3"],
  ["dois operadores seguidos: o último vale", () => digitar(["5", "+", "×", "2"]).expressao, "5×2"],
  ["não começa com operador (exceto −)", () => digitar(["+", "5"]).expressao, "5"],
  ["não aceita dois pontos no mesmo número", () => digitar(["1", ".", "2", ".", "3"]).expressao, "1.23"],
  [". sozinho vira 0.", () => digitar([".", "5"]).expressao, "0.5"],
  ["⌫ apaga o último", () => digitar(["1", "2", "⌫"]).expressao, "1"],
  ["C limpa tudo", () => digitar(["1", "+", "2", "C"]).expressao, ""],
  ["depois de = , operador continua a conta", () => digitar(["2", "+", "3", "=", "×", "2", "="]).resultado, "10"],
  ["depois de = , dígito recomeça", () => digitar(["2", "+", "3", "=", "7"]).expressao, "7"],
  ["continuar com fração: ½ × 4 = 2", () => digitar(["1", "÷", "2", "=", "×", "4", "="]).resultado, "2"],
  ["multiplicação implícita: 2(3) = 6", () => digitar(["2", "(", "3", ")", "="]).resultado, "6"],
  [") sem ( é ignorado", () => digitar(["2", ")"]).expressao, "2"],
  ["erro: 1 ÷ 0 = mostra ERRO", () => digitar(["1", "÷", "0", "="]).resultado, "ERRO"],
  ["depois de ERRO, tecla recomeça", () => digitar(["1", "÷", "0", "=", "5"]).expressao, "5"],
];
