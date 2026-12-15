// casos-teste.js — os casos de teste de calculo.js. Usados por testes.html (navegador)
// e também dá para rodar no Node. Cada caso: [descrição, função que devolve o valor, esperado].

import {
  arredondar, avaliar, aplicarTecla, estadoInicial, exibir, exibirEquacao, formatarExpressao, formatarNumero,
  limitesDeCasas, mudarCasas, resolverEquacao, resultadoNaTela, textoDoItem, textoDoResultado,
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
/** Decimal com o ângulo escolhido ("DEG" ou "RAD"). */
const decAng = (expressao, angulo) => {
  const r = avaliar(expressao, angulo);
  return r.erro ? "ERRO" : exibir(r.decimal, r.fracao, "decimal");
};
/** Aperta as teclas com a calculadora em graus ou radianos. */
const digitarEm = (angulo, teclas) => teclas.reduce(aplicarTecla, { ...estadoInicial(), angulo });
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

/** Resolve a equação e devolve o texto do LCD (ou a mensagem de erro curta), em DEC ou FRAC. */
const eq = (expressao, exibicao = "decimal") => {
  const r = resolverEquacao(expressao);
  return r.erro ? r.motivo : exibirEquacao(r.raizes, exibicao);
};
const eqFrac = (expressao) => eq(expressao, "fracao");
/** O que a fração vê quando se aperta as teclas: texto da conta com o cursor marcado por "|". */
const comCursor = (estado) => estado.expressao.slice(0, estado.expressao.length - estado.recuo) + "|" + estado.expressao.slice(estado.expressao.length - estado.recuo);
/** "x²−5x+6=0" nas teclas (o = da equação é "==" e o que calcula é "="). */
const BHASKARA = ["x", "²", "−", "5", "×", "x", "+", "6", "==", "0", "="];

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
  // --- modo SCI: valores (graus é o padrão)
  ["SCI: √(9) = 3", () => dec("√(9)"), "3"],
  ["SCI: √(2) = 1,414213562", () => dec("√(2)"), "1,414213562"],
  ["SCI: √(2)×√(2) = 2 (o erro da 16ª casa some)", () => dec("√(2)×√(2)"), "2"],
  ["SCI: sin(30°) = 0,5", () => dec("sin(30)"), "0,5"],
  ["SCI: cos(90°) = 0 (e não 6e-17)", () => dec("cos(90)"), "0"],
  ["SCI: tan(45°) = 1", () => dec("tan(45)"), "1"],
  ["SCI: tan(90°) = ERRO", () => dec("tan(90)"), "ERRO"],
  ["SCI: sin⁻¹(1) = 90°", () => dec("sin⁻¹(1)"), "90"],
  ["SCI: cos⁻¹(0,5) = 60°", () => dec("cos⁻¹(0.5)"), "60"],
  ["SCI: sin⁻¹(2) = ERRO (fora de -1..1)", () => dec("sin⁻¹(2)"), "ERRO"],
  ["SCI RAD: sin(π÷2) = 1", () => decAng("sin(π÷2)", "RAD"), "1"],
  ["SCI RAD: cos(π) = -1", () => decAng("cos(π)", "RAD"), "-1"],
  ["SCI RAD: sin⁻¹(1) = 1,570796327", () => decAng("sin⁻¹(1)", "RAD"), "1,570796327"],
  ["SCI: log(1000) = 3", () => dec("log(1000)"), "3"],
  ["SCI: ln(e) = 1", () => dec("ln(e)"), "1"],
  ["SCI: ln(0) = ERRO", () => dec("ln(0)"), "ERRO"],
  ["SCI: ln(−1) = ERRO (seria complexo)", () => dec("ln(−1)"), "ERRO"],
  ["SCI: √(−1) = ERRO (seria complexo)", () => dec("√(−1)"), "ERRO"],
  ["SCI: π = 3,141592654", () => dec("π"), "3,141592654"],
  ["SCI: e = 2,718281828", () => dec("e"), "2,718281828"],
  ["SCI: 10^(2) = 100 (10ˣ)", () => dec("10^(2"), "100"],
  ["SCI: e^(1) = e (eˣ)", () => dec("e^(1"), "2,718281828"],
  ["SCI: 2^10 = 1.024", () => dec("2^10"), "1.024"],
  ["SCI: 2^0,5 = 1,414213562", () => dec("2^0.5"), "1,414213562"],
  ["SCI: 2^−1 = 0,5", () => dec("2^−1"), "0,5"],
  ["SCI: −2^2 = -4 (a potência vem antes do sinal)", () => dec("−2^2"), "-4"],
  ["SCI: 9^9^9 = ERRO na hora (não trava)", () => dec("9^9^9"), "ERRO"],
  ["SCI: 5! = 120", () => dec("5!"), "120"],
  ["SCI: 171! = ERRO (infinito)", () => dec("171!"), "ERRO"],
  ["SCI: fração exata com x²: (1÷3)² = 1/9", () => frac("(1÷3)²"), "1/9"],
  ["SCI: fração exata com 1/x: 4⁻¹ = ¼", () => frac("4⁻¹"), "¼"],
  ["SCI: 0⁻¹ = ERRO", () => dec("0⁻¹"), "ERRO"],
  ["SCI: resultado irracional não tem fração", () => avaliar("√(2)").fracao, null],

  // --- modo SCI: teclas
  ["teclas: 2 sin( 30 ) = -> 2×sin(30) = 1", () => digitar(["2", "sin(", "3", "0", ")", "="]).resultado, "1"],
  ["teclas: multiplicação implícita antes da função", () => digitar(["2", "sin("]).expressao, "2×sin("],
  ["teclas: 2 π -> 2×π", () => digitar(["2", "π"]).expressao, "2×π"],
  ["teclas: π 2 -> π×2", () => digitar(["π", "2"]).expressao, "π×2"],
  ["teclas: 5 ² 3 -> 5²×3", () => digitar(["5", "²", "3"]).expressao, "5²×3"],
  ["teclas: 5 ² = -> 25", () => digitar(["5", "²", "="]).resultado, "25"],
  ["teclas: 5 ! = -> 120", () => digitar(["5", "!", "="]).resultado, "120"],
  ["teclas: ² no começo é ignorado", () => digitar(["²"]).expressao, ""],
  ["teclas: ^ depois de operador é ignorado", () => digitar(["2", "+", "^"]).expressao, "2+"],
  ["teclas: depois de ^ só o − entra", () => digitar(["2", "^", "×", "−", "1"]).expressao, "2^−1"],
  ["teclas: 2 ^ 3 = -> 8", () => digitar(["2", "^", "3", "="]).resultado, "8"],
  ["teclas: ) logo depois de sin( é ignorado", () => digitar(["sin(", ")"]).expressao, "sin("],
  ["teclas: ⌫ apaga a função inteira", () => digitar(["sin(", "⌫"]).expressao, ""],
  ["teclas: ⌫ apaga o ⁻¹ inteiro", () => digitar(["4", "⁻¹", "⌫"]).expressao, "4"],
  ["teclas: parêntese da função fecha sozinho: √(9 = -> 3", () => digitar(["√(", "9", "="]).resultado, "3"],
  ["teclas: graus x radianos (sin(90) em DEG = 1)", () => digitarEm("DEG", ["sin(", "9", "0", "="]).resultado, "1"],
  ["teclas: graus x radianos (sin(90) em RAD = 0,8939966636)", () => tela(digitarEm("RAD", ["sin(", "9", "0", "="]), "decimal"), "0,8939966636"],
  ["continuar: 2÷3 = ² -> (2/3)² = 4/9 (entre parênteses)", () => digitar(["2", "÷", "3", "=", "²", "="]).fracao, "4/9"],
  ["continuar: 5 = ² -> 5² sem parênteses", () => digitar(["5", "=", "²"]).expressao, "5²"],
  ["continuar: −3 = ² -> 9", () => digitar(["−", "3", "=", "²", "="]).resultado, "9"],
  ["continuar: função depois de = recomeça", () => digitar(["5", "=", "sin("]).expressao, "sin("],
  ["expressão no LCD: 1234×sin(30) -> 1.234 × sin(30)", () => formatarExpressao("1234×sin(30)"), "1.234 × sin(30)"],

  ["decimal de irracional (1,414213562): máximo = as 9 casas que ele tem", () => limitesDeCasas({ ...estadoInicial(), concluido: true, resultado: "1.414213562", continuar: "1.414213562" }).maximo, 9],

  // --- fração empilhada (a/b) em contas comuns
  ["a/b: ⟦1⁄2⟧+⟦1⁄3⟧ = 5/6", () => avaliar("⟦1⁄2⟧+⟦1⁄3⟧").fracao, "5/6"],
  ["a/b: parte com conta: ⟦1+2⁄3⟧ = 1", () => dec("⟦1+2⁄3⟧"), "1"],
  ["a/b: parêntese esquecido na parte: ⟦(1+2⁄3⟧ = 1", () => dec("⟦(1+2⁄3⟧"), "1"],
  ["a/b: parte vazia é erro", () => avaliar("⟦1⁄⟧").erro, true],
  ["a/b: dividir por zero é erro", () => avaliar("⟦1⁄0⟧").erro, true],
  ["a/b: dentro de SCI: √(⟦1⁄4⟧) = 0,5", () => dec("√(⟦1⁄4⟧)"), "0,5"],
  ["a/b no LCD de uma linha: 1/(2 × x) = 50", () => formatarExpressao("⟦1⁄2×x⟧=50"), "1/(2 × x) = 50"],
  ["a/b no histórico: 1/2 + 3", () => formatarExpressao("⟦1⁄2⟧+3"), "1/2 + 3"],

  // --- teclas: a/b, cursor e setas
  ["teclas: a/b vazio nasce com o cursor no numerador", () => comCursor(digitar(["a/b"])), "⟦|⁄⟧"],
  ["teclas: o número antes vira numerador (cursor no denominador)", () => comCursor(digitar(["1", "2", "a/b"])), "⟦12⁄|⟧"],
  ["teclas: a/b depois de 5. tira o ponto do numerador", () => comCursor(digitar(["5", ".", "a/b"])), "⟦5⁄|⟧"],
  ["teclas: → sai do denominador", () => comCursor(digitar(["1", "a/b", "2", "→"])), "⟦1⁄2⟧|"],
  ["teclas: → do numerador pula para o denominador", () => comCursor(digitar(["a/b", "1", "→", "2"])), "⟦1⁄2|⟧"],
  ["teclas: ← volta para dentro da fração", () => comCursor(digitar(["1", "a/b", "2", "→", "←"])), "⟦1⁄2|⟧"],
  ["teclas: ← ← do denominador vai ao fim do numerador", () => comCursor(digitar(["1", "a/b", "2", "←", "←"])), "⟦1|⁄2⟧"],
  ["teclas: digitar no numerador depois de voltar", () => digitar(["a/b", "1", "→", "2", "←", "←", "3"]).expressao, "⟦13⁄2⟧"],
  ["teclas: depois da fração, dígito multiplica: ⟦1⁄2⟧×3", () => digitar(["1", "a/b", "2", "→", "3"]).expressao, "⟦1⁄2⟧×3"],
  ["teclas: → no fim não faz nada", () => comCursor(digitar(["5", "→"])), "5|"],
  ["teclas: ← em conta comum move o cursor e dá para inserir no meio", () => digitar(["1", "2", "←", "9"]).expressao, "192"],
  ["teclas: ← passa pelo bloco sin( inteiro", () => comCursor(digitar(["sin(", "←"])), "|sin("],
  ["teclas: a/b dentro de fração é ignorado", () => digitar(["a/b", "a/b"]).expressao, "⟦⁄⟧"],
  ["teclas: ⌫ no denominador apaga o dígito", () => comCursor(digitar(["1", "a/b", "2", "⌫"])), "⟦1⁄|⟧"],
  ["teclas: ⌫ no denominador vazio desfaz a fração", () => comCursor(digitar(["1", "a/b", "⌫"])), "1|"],
  ["teclas: ⌫ na fração toda vazia remove tudo", () => comCursor(digitar(["a/b", "⌫"])), "|"],
  ["teclas: ⌫ logo depois da fração entra nela (não apaga)", () => comCursor(digitar(["1", "a/b", "2", "→", "⌫"])), "⟦1⁄2|⟧"],
  ["teclas: ) no denominador ignora o ( do numerador", () => digitar(["a/b", "(", "1", "→", ")"]).expressao, "⟦(1⁄⟧"],
  ["teclas: ⟦1⁄3⟧ + ⟦1⁄6⟧ = ½", () => tela(digitar(["1", "a/b", "3", "→", "+", "1", "a/b", "6", "→", "="]), "fracao"), "½"],
  ["teclas: operador no começo do denominador é ignorado", () => digitar(["1", "a/b", "+"]).expressao, "⟦1⁄⟧"],
  ["teclas: estado salvo sem recuo (versão antiga) continua funcionando", () => { const { recuo, ...antigo } = digitar(["1", "2"]); return aplicarTecla(antigo, "3").expressao; }, "123"],
  ["teclas: ← depois de = reabre a conta", () => comCursor(digitar(["1", "+", "2", "=", "←"])), "1+|2"],
  ["teclas: → depois de = reabre a conta sem mexer", () => digitar(["1", "+", "2", "=", "→"]).concluido, false],

  // --- teclas: x e o sinal de igual da equação
  ["teclas: 2 x -> 2×x", () => digitar(["2", "x"]).expressao, "2×x"],
  ["teclas: x 2 -> x×2", () => digitar(["x", "2"]).expressao, "x×2"],
  ["teclas: x x -> x×x", () => digitar(["x", "x"]).expressao, "x×x"],
  ["teclas: x depois de ⟧ multiplica", () => digitar(["1", "a/b", "2", "→", "x"]).expressao, "⟦1⁄2⟧×x"],
  ["teclas: x = fica x=", () => digitar(["x", "=="]).expressao, "x="],
  ["teclas: = da equação no começo é ignorado", () => digitar(["=="]).expressao, ""],
  ["teclas: só um = por equação", () => digitar(["x", "==", "=="]).expressao, "x="],
  ["teclas: = depois de operador é ignorado", () => digitar(["x", "+", "=="]).expressao, "x+"],
  ["teclas: = dentro de fração é ignorado", () => digitar(["a/b", "x", "=="]).expressao, "⟦x⁄⟧"],
  ["teclas: = com parêntese aberto é ignorado", () => digitar(["(", "x", "=="]).expressao, "(x"],
  ["teclas: depois do = só o menos abre número negativo", () => digitar(["x", "==", "+", "−", "3"]).expressao, "x=−3"],
  ["teclas: ao vivo mostra o número digitado depois do =", () => digitar(["x", "==", "5", "0"]).resultado, "50"],

  // --- equações: valores (1º grau e frações algébricas)
  ["EQ: 1÷(2×x) = 50 -> x = 1/100", () => eqFrac("1÷(2×x)=50"), "x=1/100"],
  ["EQ: 1÷(2×x) = 50 em decimal -> x = 0,01", () => eq("1÷(2×x)=50"), "x=0,01"],
  ["EQ: com a fração empilhada ⟦1⁄2×x⟧ = 50 -> 1/100", () => eqFrac("⟦1⁄2×x⟧=50"), "x=1/100"],
  ["EQ: 3x + 2 = 11 -> x = 3", () => eq("3×x+2=11"), "x=3"],
  ["EQ: 2x = 1 -> x = ½", () => eqFrac("2×x=1"), "x=½"],
  ["EQ: 0,5x = 1,5 -> x = 3", () => eq("0.5×x=1.5"), "x=3"],
  ["EQ: −x = 3 -> x = −3", () => eq("−x=3"), "x=-3"],
  ["EQ: x também do lado direito: 5 = 2x + 1 -> x = 2", () => eq("5=2×x+1"), "x=2"],
  ["EQ: (x+1)÷(x−2) = 3 -> x = 7/2", () => eqFrac("(x+1)÷(x−2)=3"), "x=7/2"],
  ["EQ: (x+1)÷(x−2) = 3 em decimal -> 3,5", () => eq("(x+1)÷(x−2)=3"), "x=3,5"],
  ["EQ: 1/x + 1/x + 1/x = 3 -> x = 1", () => eq("1÷x+1÷x+1÷x=3"), "x=1"],
  ["EQ: x⁻¹ = 4 -> x = ¼", () => eqFrac("x⁻¹=4"), "x=¼"],
  ["EQ: x^2 = 9 -> ±3", () => eq("x^2=9"), "x=±3"],

  // --- equações: 2º grau
  ["EQ2: x²−5x+6 = 0 -> x1 = 2 e x2 = 3", () => eq("x²−5×x+6=0"), "x1=2\nx2=3"],
  ["EQ2: x² = 2 -> ±1,414213562", () => eq("x²=2"), "x=±1,414213562"],
  ["EQ2: irracional não tem fração (FRAC mostra decimal)", () => eqFrac("x²=2"), "x=±1,414213562"],
  ["EQ2: x²−x−1 = 0 (número de ouro)", () => eq("x²−x−1=0"), "x1=-0,6180339887\nx2=1,618033989"],
  ["EQ2: 2x²−x−1 = 0 em fração -> -½ e 1", () => eqFrac("2×x²−x−1=0"), "x1=-½\nx2=1"],
  ["EQ2: x² = x -> 0 e 1", () => eq("x²=x"), "x1=0\nx2=1"],
  ["EQ2: delta zero tem uma raiz só: x²−2x+1 = 0 -> 1", () => eq("x²−2×x+1=0"), "x=1"],
  ["EQ2: sem raiz real: x²+1 = 0", () => eq("x²+1=0"), "SEM RAIZ REAL"],
  ["EQ2: raiz que zera o denominador é descartada: (x²−1)÷(x−1) = 2", () => eq("(x²−1)÷(x−1)=2"), "SEM SOLUÇÃO"],
  ["EQ2: 1/x + 1/(x+1) = 1 -> duas raízes irracionais", () => eq("1÷x+1÷(x+1)=1"), "x1=-0,6180339887\nx2=1,618033989"],
  ["EQ2: potência com ^ e parênteses: (x−1)^2 = 4 -> -1 e 3", () => eq("(x−1)^2=4"), "x1=-1\nx2=3"],

  // --- equações: sem resposta única e erros
  ["EQ: x+1 = x+2 não tem solução", () => eq("x+1=x+2"), "SEM SOLUÇÃO"],
  ["EQ: 1÷x = 0 não tem solução", () => eq("1÷x=0"), "SEM SOLUÇÃO"],
  ["EQ: 2x = x+x vale para qualquer x", () => eq("2×x=x+x"), "QUALQUER x"],
  ["EQ: (x−1)÷(x−1) = 1 vale para qualquer x", () => eq("(x−1)÷(x−1)=1"), "QUALQUER x"],
  ["EQ: x³ = 8 passa do 2º grau", () => eq("x^3=8"), "SÓ ATÉ GRAU 2"],
  ["EQ: x÷0 = 1 é erro", () => eq("x÷0=1"), "ERRO"],
  ["EQ: x ÷ (x−x) = 1 é erro (divide por zero)", () => eq("x÷(x−x)=1"), "ERRO"],
  ["EQ: sem = pede o =", () => eq("2×x+1"), "FALTA O ="],
  ["EQ: sem x pede o x", () => eq("2=2"), "FALTA x"],
  ["EQ: dois = é erro", () => eq("x=5=5"), "ERRO"],
  ["EQ: conta incompleta é erro", () => eq("x+=5"), "ERRO"],
  ["EQ: expoente com x não é aceito", () => eq("2^x=8"), "ERRO"],
  ["EQ: função com x não é aceita (só até 2º grau)", () => eq("sin(x)=0"), "ERRO"],
  ["EQ: parte vazia da fração é erro", () => eq("⟦1⁄⟧=x"), "ERRO"],

  // --- equações: pelas teclas (estado, LCD, histórico)
  ["EQ teclas: 1 a/b 2×x → = 50 = -> 1/100", () => { const e = digitar(["1", "a/b", "2", "×", "x", "→", "==", "5", "0", "="]); return textoDoResultado(e, "fracao"); }, "x=1/100"],
  ["EQ teclas: mesma conta em decimal -> 0,01", () => textoDoResultado(digitar(["1", "a/b", "2", "×", "x", "→", "==", "5", "0", "="]), "decimal"), "x=0,01"],
  ["EQ teclas: guarda a conta e a raiz (equacao, fracao, continuar)", () => { const e = digitar(["2", "x", "==", "1", "="]); return [e.equacao, e.fracao, e.continuar, e.raizes.length].join("|"); }, "true|1/2|1/2|1"],
  ["EQ teclas: duas raízes (x²−5x+6 = 0)", () => textoDoResultado(digitar(BHASKARA), "decimal"), "x1=2\nx2=3"],
  ["EQ teclas: duas raízes não têm continuar", () => digitar(BHASKARA).continuar, ""],
  ["EQ teclas: depois de duas raízes, × é ignorado (não há valor para continuar)", () => { const e = digitar([...BHASKARA, "×"]); return e.concluido + "|" + e.expressao; }, "true|x²−5×x+6=0"],
  ["EQ teclas: depois de duas raízes, ² é ignorado (nada de parênteses vazios)", () => digitar([...BHASKARA, "²"]).expressao, "x²−5×x+6=0"],
  ["EQ teclas: depois de duas raízes, um dígito recomeça", () => digitar([...BHASKARA, "7"]).expressao, "7"],
  ["EQ teclas: depois de uma raiz, × continua a conta: x=3 × 2 = 6", () => digitar(["x", "==", "3", "=", "×", "2", "="]).resultado, "6"],
  ["EQ teclas: ERRO de equação mostra a mensagem", () => digitar(["x", "="]).resultado, "FALTA O ="],
  ["EQ teclas: SEM SOLUÇÃO é erro (a próxima tecla recomeça)", () => { const e = digitar(["x", "+", "1", "==", "x", "+", "2", "="]); return e.erro + "|" + e.resultado; }, "true|SEM SOLUÇÃO"],
  ["EQ teclas: ⌫ depois de resolver volta a editar a mesma equação", () => { const e = digitar(["2", "x", "==", "1", "=", "⌫"]); return e.expressao + "|" + e.equacao + "|" + e.concluido; }, "2×x=1|false|false"],
  ["EQ teclas: botões de casas ficam apagados com duas raízes", () => botoes(digitar(BHASKARA)), "apagado/apagado"],
  ["EQ teclas: 3x = 1 -> x = 0,3333333333 e os botões de casas acendem", () => { const e = digitar(["3", "x", "==", "1", "="]); return textoDoResultado(e, "decimal") + "|" + botoes(e); }, "x=0,3333333333|aceso/aceso"],
  ["EQ teclas: casas valem para x: 3x=1 com 2 casas -> x=0,33", () => textoDoResultado(comCasas(["3", "x", "==", "1", "="], ...menos(8)), "decimal"), "x=0,33"],
  ["EQ histórico: duas raízes em uma linha", () => textoDoItem({ equacao: true, raizes: digitar(BHASKARA).raizes, valor: "2", fracao: null, continuar: "" }, "decimal"), "x=2 ou 3"],
  ["EQ histórico: conta comum segue como antes", () => textoDoItem({ valor: "0.5", fracao: "1/2", continuar: "1/2" }, "fracao"), "½"],
  ["EQ histórico: formatarExpressao da equação com fração", () => formatarExpressao("⟦1⁄2×x⟧=50"), "1/(2 × x) = 50"],
];
