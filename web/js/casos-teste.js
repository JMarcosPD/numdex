// casos-teste.js — os casos de teste de calculo.js. Usados por testes.html (navegador)
// e também dá para rodar no Node. Cada caso: [descrição, função que devolve o valor, esperado].

import {
  arredondar, avaliar, aplicarTecla, estadoInicial, exibir, formatarExpressao, formatarNumero,
  limitesDeCasas, mudarCasas, resultadoNaTela,
} from "./calculo.js";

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
const tela = (estado, exibicao) => exibir(resultadoNaTela(estado), estado.fracao, exibicao);

/** Faz a conta e aperta os botões de casas (-1 = menos, +1 = mais) em sequência. */
const comCasas = (teclas, ...deltas) => deltas.reduce(mudarCasas, digitar(teclas));
const UM_TERCO = ["1", "÷", "3", "="];
const menos = (n) => Array(n).fill(-1);
/** "menos/mais" do estado: o que cada botão mostra, "aceso" ou "apagado" (texto, porque os testes comparam com ===). */
const botoes = (estado) => {
  const l = limitesDeCasas(estado);
  const nome = (aceso) => (aceso ? "aceso" : "apagado");
  return `${nome(l.podeMenos)}/${nome(l.podeMais)}`;
};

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

  // --- arredondar(valor exato, casas): sempre com as casas pedidas, meio para cima
  ["arredondar 1/3 em 2 casas = 0.33", () => arredondar("1/3", 2), "0.33"],
  ["arredondar 2/3 em 2 casas = 0.67", () => arredondar("2/3", 2), "0.67"],
  ["arredondar 2/3 em 0 casas = 1", () => arredondar("2/3", 0), "1"],
  ["arredondar 1/2 em 0 casas = 1 (meio sobe)", () => arredondar("1/2", 0), "1"],
  ["arredondar -1/2 em 0 casas = -1 (longe do zero)", () => arredondar("-1/2", 0), "-1"],
  ["arredondar -2/3 em 2 casas = -0.67", () => arredondar("-2/3", 2), "-0.67"],
  ["arredondar 199/200 em 2 casas mantém o zero: 1.00", () => arredondar("199/200", 2), "1.00"],
  ["arredondar não deixa -0: -1/1000 em 2 casas = 0.00", () => arredondar("-1/1000", 2), "0.00"],
  ["arredondar 1/3 em 15 casas = 0.333333333333333", () => arredondar("1/3", 15), "0.333333333333333"],
  ["arredondar um decimal (irracional): 1.414213562 em 2 casas = 1.41", () => arredondar("1.414213562", 2), "1.41"],
  ["arredondar texto estranho devolve null", () => arredondar("1e-7", 2), null],

  // --- botões de casas decimais (mudarCasas / limitesDeCasas)
  ["1÷3= menos uma casa: 0,333333333", () => tela(comCasas(UM_TERCO, -1), "decimal"), "0,333333333"],
  ["1÷3= até 2 casas: 0,33", () => tela(comCasas(UM_TERCO, ...menos(8)), "decimal"), "0,33"],
  ["2÷3= até 2 casas arredonda para cima: 0,67", () => tela(comCasas(["2", "÷", "3", "="], ...menos(8)), "decimal"), "0,67"],
  ["1÷3= até 0 casas: 0", () => tela(comCasas(UM_TERCO, ...menos(10)), "decimal"), "0"],
  ["menos até 2 casas e depois mais: 0,333", () => tela(comCasas(UM_TERCO, ...menos(8), 1), "decimal"), "0,333"],
  ["mais além do automático mostra dígitos reais: 15 casas", () => tela(comCasas(UM_TERCO, 1, 1, 1, 1, 1, 1), "decimal"), "0,333333333333333"],
  ["resultado novo começa no automático (casas = null)", () => digitar(UM_TERCO).casas, null],
  ["nova conta depois de arredondar volta ao automático (casas = null)", () => aplicarTecla(aplicarTecla(aplicarTecla(comCasas(UM_TERCO, ...menos(8)), "C"), "2"), "=").casas, null],
  ["continuar é exato mesmo arredondado: 1÷3= (2 casas) ×3= -> 1", () => aplicarTecla(aplicarTecla(aplicarTecla(aplicarTecla(comCasas(UM_TERCO, ...menos(8)), "×"), "3"), "="), "=").resultado, "1"],
  ["valor exato guardado não muda ao arredondar", () => comCasas(UM_TERCO, ...menos(8)).continuar, "1/3"],
  ["botões da dízima 1÷3=: os dois acesos", () => botoes(digitar(UM_TERCO)), "aceso/aceso"],
  ["botões em 1÷2= (0,5): só − aceso (não inventa zeros)", () => botoes(digitar(["1", "÷", "2", "="])), "aceso/apagado"],
  ["botões em inteiro 4÷2=: os dois apagados", () => botoes(digitar(["4", "÷", "2", "="])), "apagado/apagado"],
  ["botões digitando (sem =): apagados", () => botoes(digitar(["1", ".", "5", "5"])), "apagado/apagado"],
  ["botões em ERRO: apagados", () => botoes(digitar(["1", "÷", "0", "="])), "apagado/apagado"],
  ["botões depois de arredondar 1÷3 até 0,33: os dois acesos", () => botoes(comCasas(UM_TERCO, ...menos(8))), "aceso/aceso"],
  ["botões em 0 casas: − apagado, + aceso", () => botoes(comCasas(UM_TERCO, ...menos(10))), "apagado/aceso"],
  ["botões no limite de 15 casas: + apagado", () => botoes(comCasas(UM_TERCO, 1, 1, 1, 1, 1, 1)), "aceso/apagado"],
  ["botões apagados não mudam nada (4÷2= continua 2)", () => tela(comCasas(["4", "÷", "2", "="], -1, 1), "decimal"), "2"],
  ["+ em 1÷8= (0,125 exato) não passa de 3 casas", () => tela(comCasas(["1", "÷", "8", "="], 1, 1), "decimal"), "0,125"],
  ["1÷8= menos uma casa: 0,13 (meio sobe)", () => tela(comCasas(["1", "÷", "8", "="], -1), "decimal"), "0,13"],
  ["negativo: −2÷3= até 2 casas: -0,67", () => tela(comCasas(["−", "2", "÷", "3", "="], ...menos(8)), "decimal"), "-0,67"],
  ["milhar com casas: 100÷3= até 2 casas: 33,33", () => tela(comCasas(["1", "0", "0", "÷", "3", "="], ...menos(6)), "decimal"), "33,33"],
  ["milhar: 2000÷3= até 2 casas: 666,67", () => tela(comCasas(["2", "0", "0", "0", "÷", "3", "="], ...menos(5)), "decimal"), "666,67"],
  ["decimal de irracional (1,414213562): máximo = as 9 casas que ele tem", () => limitesDeCasas({ ...estadoInicial(), concluido: true, resultado: "1.414213562", continuar: "1.414213562" }).maximo, 9],
];
