// casos-teste.js — os casos de teste de calculo.js. Usados por testes.html (navegador)
// e também dá para rodar no Node. Cada caso: [descrição, função que devolve o valor, esperado].

import { avaliar, aplicarTecla, estadoInicial, exibir, formatarExpressao, formatarNumero } from "./calculo.js";

/** Aperta várias teclas em sequência ("1 + 2 =" -> ["1","+","2","="]) e devolve o estado final. */
export function digitar(teclas) {
  return teclas.reduce(aplicarTecla, estadoInicial());
}

/** O que o LCD mostra para a expressão, com o botão em DEC ou em FRAC. */
const mostrar = (expressao, exibicao) => {
  const r = avaliar(expressao);
  return r.erro ? "ERRO" : exibir(r.decimal, r.fracao, exibicao);
};
const dec = (expressao) => mostrar(expressao, "decimal");
const frac = (expressao) => mostrar(expressao, "fracao");
const tela = (estado, exibicao) => exibir(estado.resultado, estado.fracao, exibicao);

export const casos = [
  // --- frações exatas (botão em FRAC)
  ["FRAC: 1/3 + 1/6 = ½", () => frac("1÷3+1÷6"), "½"],
  ["FRAC: 1/2 + 1/2 = 1", () => frac("1÷2+1÷2"), "1"],
  ["FRAC: 3/4 -> ¾", () => frac("3÷4"), "¾"],
  ["FRAC: 1/4 -> ¼", () => frac("1÷4"), "¼"],
  ["FRAC: 1/2 × 5/3 = 5/6", () => frac("1÷2×5÷3"), "5/6"],
  ["FRAC: 1/3 fica exato (1/3)", () => frac("1÷3"), "1/3"],
  ["FRAC: fração negativa 1/2 − 1 = -½", () => frac("1÷2−1"), "-½"],
  ["FRAC: 2 ÷ 3 = 2/3", () => frac("2÷3"), "2/3"],
  ["FRAC: 10 ÷ 4 = 5/2", () => frac("10÷4"), "5/2"],
  ["FRAC: 0.1 + 0.2 = 3/10", () => frac("0.1+0.2"), "3/10"],
  ["fração disponível em ½", () => avaliar("1÷2").fracao, "1/2"],
  ["sem fração em resultado inteiro", () => avaliar("4÷2").fracao, null],

  // --- decimais com vírgula (botão em DEC, o padrão)
  ["DEC: 1 ÷ 3 = 0,3333333333", () => dec("1÷3"), "0,3333333333"],
  ["DEC: 2 ÷ 3 arredonda = 0,6666666667", () => dec("2÷3"), "0,6666666667"],
  ["DEC: 1 ÷ 7 = 0,1428571429", () => dec("1÷7"), "0,1428571429"],
  ["DEC: 100 ÷ 3 = 33,33333333 (10 algarismos)", () => dec("100÷3"), "33,33333333"],
  ["DEC: -1 ÷ 3 = -0,3333333333", () => dec("−1÷3"), "-0,3333333333"],
  ["DEC: 1 ÷ 8 = 0,125 (sem zeros sobrando)", () => dec("1÷8"), "0,125"],
  ["DEC: 1 ÷ 1024 sai exato", () => dec("1÷1024"), "0,0009765625"],
  ["DEC: 1/3 + 1/6 = 0,5", () => dec("1÷3+1÷6"), "0,5"],
  ["DEC: 10 ÷ 4 = 2,5", () => dec("10÷4"), "2,5"],
  ["DEC: 0.1 + 0.2 = 0,3 (exato)", () => dec("0.1+0.2"), "0,3"],
  ["DEC: vírgula na entrada: 0,5 + 0,25 = 0,75", () => dec("0,5+0,25"), "0,75"],
  ["DEC: arredondar pode virar inteiro (0,99999999999 -> 1)", () => dec("0.99999999999"), "1"],
  ["DEC em inteiro: 7", () => dec("14÷2"), "7"],
  ["FRAC em inteiro continua inteiro: 7", () => frac("14÷2"), "7"],

  // --- milhar
  ["milhar: 1234567 ÷ 10 = 123.456,7", () => dec("1234567÷10"), "123.456,7"],
  ["milhar: 1000 × 1000 = 1.000.000", () => dec("1000×1000"), "1.000.000"],
  ["milhar negativo: -1234,5", () => dec("−1234.5"), "-1.234,5"],
  ["número sendo digitado: 12. -> 12,", () => formatarNumero("12."), "12,"],
  ["irracional (√2) formatado: 1,414213562", () => formatarNumero("1.414213562"), "1,414213562"],
  ["ERRO não é formatado", () => formatarNumero("ERRO"), "ERRO"],
  ["expressão no LCD: 1234.5÷3 -> 1.234,5 ÷ 3", () => formatarExpressao("1234.5÷3"), "1.234,5 ÷ 3"],

  // --- operações e precedência
  ["2 + 3 × 4 = 14", () => dec("2+3×4"), "14"],
  ["(2 + 3) × 4 = 20", () => dec("(2+3)×4"), "20"],
  ["parêntese esquecido: (1+2 = 3", () => dec("(1+2"), "3"],
  ["menos unário: −5 + 2 = -3", () => dec("−5+2"), "-3"],

  // --- erros
  ["divisão por zero é erro", () => avaliar("1÷0").erro, true],
  ["conta incompleta é erro", () => avaliar("5+").erro, true],
  ["lixo é erro", () => avaliar("abc(").erro, true],
  ["import() é bloqueado", () => avaliar("import(1)").erro, true],

  // --- teclas (aplicarTecla)
  ["1 + 2 = -> 3", () => digitar(["1", "+", "2", "="]).resultado, "3"],
  ["digitar 1 ÷ 3 + 1 ÷ 6 = -> FRAC ½", () => tela(digitar(["1", "÷", "3", "+", "1", "÷", "6", "="]), "fracao"), "½"],
  ["digitar 1 ÷ 3 = -> DEC 0,3333333333", () => tela(digitar(["1", "÷", "3", "="]), "decimal"), "0,3333333333"],
  ["alternar não perde nada: 1 ÷ 3 = em FRAC -> 1/3", () => tela(digitar(["1", "÷", "3", "="]), "fracao"), "1/3"],
  ["resultado ao vivo mostra o número digitado", () => digitar(["1", "2", "+", "3"]).resultado, "3"],
  ["ao vivo com vírgula e milhar: 1234.5", () => tela(digitar(["1", "2", "3", "4", ".", "5"]), "decimal"), "1.234,5"],
  ["ao vivo ignora FRAC (não há fração)", () => tela(digitar(["1", ".", "5"]), "fracao"), "1,5"],
  ["dois operadores seguidos: o último vale", () => digitar(["5", "+", "×", "2"]).expressao, "5×2"],
  ["não começa com operador (exceto −)", () => digitar(["+", "5"]).expressao, "5"],
  ["não aceita dois pontos no mesmo número", () => digitar(["1", ".", "2", ".", "3"]).expressao, "1.23"],
  [". sozinho vira 0.", () => digitar([".", "5"]).expressao, "0.5"],
  ["⌫ apaga o último", () => digitar(["1", "2", "⌫"]).expressao, "1"],
  ["C limpa tudo", () => digitar(["1", "+", "2", "C"]).expressao, ""],
  ["depois de = , operador continua a conta", () => digitar(["2", "+", "3", "=", "×", "2", "="]).resultado, "10"],
  ["depois de = , dígito recomeça", () => digitar(["2", "+", "3", "=", "7"]).expressao, "7"],
  ["continuar com fração: ½ × 4 = 2", () => digitar(["1", "÷", "2", "=", "×", "4", "="]).resultado, "2"],
  ["continuar é exato: (1 ÷ 3) × 3 = 1", () => digitar(["1", "÷", "3", "=", "×", "3", "="]).resultado, "1"],
  ["multiplicação implícita: 2(3) = 6", () => digitar(["2", "(", "3", ")", "="]).resultado, "6"],
  [") sem ( é ignorado", () => digitar(["2", ")"]).expressao, "2"],
  ["erro: 1 ÷ 0 = mostra ERRO", () => tela(digitar(["1", "÷", "0", "="]), "decimal"), "ERRO"],
  ["depois de ERRO, tecla recomeça", () => digitar(["1", "÷", "0", "=", "5"]).expressao, "5"],
];
