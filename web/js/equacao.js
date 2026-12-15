// equacao.js — resolve equações com x de 1º e 2º grau, inclusive com frações algébricas
// (ex.: 1/(2x) = 50 ou (x+1)/(x−2) = 3). NÃO mexe no DOM e NÃO usa eval nem math.js:
// o próprio arquivo lê a conta (tokens -> parser) e faz a álgebra com frações exatas.
//
// Como funciona, em 4 passos:
//   1. A conta vira uma "função racional": um polinômio em cima e outro embaixo
//      (x² − 1) / (x − 1). Cada polinômio é uma lista de coeficientes: [c0, c1, c2] = c0 + c1·x + c2·x².
//   2. Esquerda = direita vira  P(x) = 0, onde P = esquerda.cima·direita.baixo − direita.cima·esquerda.baixo.
//   3. Resolve P: 1º grau é uma divisão; 2º grau é Bhaskara (raiz exata se o delta for quadrado perfeito).
//   4. Joga fora as raízes que zeram algum denominador (x = 1 não serve em 1/(x−1)).
//
// Os números são BigInt (inteiros sem limite): com números comuns do JS, 1/3 + 1/6 teria erro de arredondamento.

class ErroEq extends Error {}
const falhar = (motivo) => {
  throw new ErroEq(motivo);
};

// Mensagens que vão para o LCD (curtas: cabem no resultado)
const ERRO = "ERRO";
const GRAU_ALTO = "SÓ ATÉ GRAU 2";
const MAX_GRAU = 8;   // trava intermediária: nenhuma conta passa disso (o resolvedor só entende até 2 no fim)

// ---------------------------------------------------------------- frações exatas { n, d } (d > 0, simplificada)

const modulo = (a) => (a < 0n ? -a : a);
function mdc(a, b) {
  a = modulo(a);
  b = modulo(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

function fr(n, d = 1n) {
  if (d === 0n) falhar(ERRO);   // divisão por zero
  if (d < 0n) [n, d] = [-n, -d];
  const g = mdc(n, d) || 1n;
  return { n: n / g, d: d / g };
}

const ZERO = fr(0n);
const UM_F = fr(1n);
const fSoma = (a, b) => fr(a.n * b.d + b.n * a.d, a.d * b.d);
const fSub = (a, b) => fr(a.n * b.d - b.n * a.d, a.d * b.d);
const fMul = (a, b) => fr(a.n * b.n, a.d * b.d);
const fDiv = (a, b) => fr(a.n * b.d, a.d * b.n);
const fNeg = (a) => ({ n: -a.n, d: a.d });
const fEhZero = (a) => a.n === 0n;
const fSinal = (a) => (a.n > 0n ? 1 : a.n < 0n ? -1 : 0);
const fParaNumero = (a) => Number(a.n) / Number(a.d);

/** Raiz quadrada inteira exata (BigInt) ou null se n não é quadrado perfeito. Método de Newton. */
function raizInteira(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt((n.toString(2).length + 1) >> 1);   // começa acima da raiz e vai descendo
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) break;
    x = y;
  }
  return x * x === n ? x : null;
}

/** Raiz quadrada exata de uma fração (só existe se cima e baixo são quadrados perfeitos), ou null. */
function raizDeFracao(f) {
  const cima = raizInteira(f.n);
  const baixo = raizInteira(f.d);
  return cima !== null && baixo !== null ? fr(cima, baixo) : null;
}

// ---------------------------------------------------------------- polinômios: [c0, c1, c2, ...]; zero = []

const aparar = (p) => {
  while (p.length && fEhZero(p[p.length - 1])) p.pop();
  return p;
};
const grau = (p) => p.length - 1;   // polinômio zero tem grau -1

function pSoma(a, b) {
  const r = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) r.push(fSoma(a[i] ?? ZERO, b[i] ?? ZERO));
  return aparar(r);
}
const pSub = (a, b) => pSoma(a, b.map(fNeg));

function pMul(a, b) {
  if (!a.length || !b.length) return [];
  const r = Array(a.length + b.length - 1).fill(ZERO);
  a.forEach((x, i) => b.forEach((y, j) => (r[i + j] = fSoma(r[i + j], fMul(x, y)))));
  return aparar(r);
}

/** Divisão de polinômios (como a divisão "de chave"): a = q·b + r. b não pode ser zero. */
function pDivisao(a, b) {
  const r = [...a];
  const q = Array(Math.max(0, a.length - b.length + 1)).fill(ZERO);
  while (r.length >= b.length) {
    const k = r.length - b.length;
    const c = fDiv(r[r.length - 1], b[b.length - 1]);
    q[k] = c;
    b.forEach((coef, i) => (r[i + k] = fSub(r[i + k], fMul(c, coef))));
    aparar(r);   // o termo de cima zerou, então o resto encolhe e o laço termina
  }
  return { q: aparar(q), r };
}

/** Maior divisor comum (algoritmo de Euclides) já "mônico" (coeficiente de cima = 1). */
function pMdc(a, b) {
  while (b.length) [a, b] = [b, pDivisao(a, b).r];
  return a.length ? a.map((c) => fDiv(c, a[a.length - 1])) : a;
}

/** Valor de P(x) para x fração exata (regra de Horner). */
function pAvaliar(p, x) {
  return p.reduceRight((acc, c) => fSoma(fMul(acc, x), c), ZERO);
}

/** Valor aproximado de P(x) e a "escala" dos termos, para comparar com zero sem se enganar. */
function pAvaliarNumero(p, x) {
  let valor = 0;
  let escala = 0;
  for (let i = p.length - 1; i >= 0; i--) {
    const c = fParaNumero(p[i]);
    valor = valor * x + c;
    escala = escala * Math.abs(x) + Math.abs(c);
  }
  return { valor, escala };
}

// ---------------------------------------------------------------- funções racionais { n, d } (polinômio / polinômio)

const UM = [UM_F];
const constante = (f) => ({ n: fEhZero(f) ? [] : [f], d: UM });
const VARIAVEL = { n: [ZERO, UM_F], d: UM };

/** Corta os fatores iguais de cima e de baixo e deixa o baixo com coeficiente líder 1. */
function reduzir({ n, d }) {
  if (grau(n) > MAX_GRAU * 2 || grau(d) > MAX_GRAU * 2) falhar(GRAU_ALTO);
  if (!n.length) return { n: [], d: UM };
  const g = pMdc(n, d);
  if (grau(g) > 0) {
    n = pDivisao(n, g).q;
    d = pDivisao(d, g).q;
  }
  const lider = d[d.length - 1];
  return { n: n.map((c) => fDiv(c, lider)), d: d.map((c) => fDiv(c, lider)) };
}

const rSoma = (a, b) => reduzir({ n: pSoma(pMul(a.n, b.d), pMul(b.n, a.d)), d: pMul(a.d, b.d) });
const rSub = (a, b) => reduzir({ n: pSub(pMul(a.n, b.d), pMul(b.n, a.d)), d: pMul(a.d, b.d) });
const rMul = (a, b) => reduzir({ n: pMul(a.n, b.n), d: pMul(a.d, b.d) });
const rNeg = (a) => ({ n: a.n.map(fNeg), d: a.d });

/**
 * a ÷ b. Dividir por zero é erro; dividir por algo com x anota "b.n não pode ser zero"
 * em ctx.restricoes. Depois que a álgebra "corta" um fator (x²−1)/(x−1), a restrição
 * x ≠ 1 continuaria perdida: por isso a lista guarda cada divisor.
 */
function rDiv(a, b, ctx) {
  if (!b.n.length) falhar(ERRO);
  if (grau(b.n) > 0) ctx.restricoes.push(b.n);
  return rMul(a, { n: b.d, d: b.n });
}

function rPotencia(base, k, ctx) {
  let r = { n: UM, d: UM };
  for (let i = 0; i < Math.abs(k); i++) r = rMul(r, base);
  return k < 0 ? rDiv({ n: UM, d: UM }, r, ctx) : r;
}

/** O expoente de ^ precisa ser um número inteiro (constante): x^2 sim, 2^x ou x^0,5 não. */
function expoenteInteiro(r) {
  const constanteInteira = grau(r.n) <= 0 && r.d.length === 1 && (!r.n.length || r.n[0].d === 1n);
  if (!constanteInteira) falhar(ERRO);
  const k = r.n.length ? r.n[0].n : 0n;
  if (modulo(k) > BigInt(MAX_GRAU)) falhar(GRAU_ALTO);
  return Number(k);
}

// ---------------------------------------------------------------- leitura da conta

/** Texto das teclas -> lista de pedaços { t: tipo, v: valor }. Qualquer caractere estranho é erro. */
function tokenizar(texto) {
  const tokens = [];
  let i = 0;
  while (i < texto.length) {
    const numero = /^(\d+\.?\d*|\.\d+)/.exec(texto.slice(i));
    if (numero) {
      tokens.push({ t: "num", v: numero[0] });
      i += numero[0].length;
    } else if (texto.startsWith("⁻¹", i)) {
      tokens.push({ t: "⁻¹" });
      i += 2;
    } else {
      const c = texto[i] === "-" ? "−" : texto[i];
      if (!"x+−×÷/()^²=⟦⁄⟧".includes(c)) falhar(ERRO);
      tokens.push({ t: c });
      i++;
    }
  }
  return tokens;
}

function lerNumero(texto) {
  const [inteira, decimal = ""] = texto.split(".");
  return fr(BigInt((inteira || "0") + decimal), 10n ** BigInt(decimal.length));
}

/**
 * Parser descendente recursivo: uma função por "nível" de precedência, do mais fraco ao mais forte.
 *   soma (+ −)  ->  termo (× ÷)  ->  unário (−)  ->  potência (^ ² ⁻¹)  ->  átomo (número, x, (…), fração)
 * É o mesmo jeito que o math.js lê "2+3×4": o × "gruda" antes do +.
 */
function lerEquacao(tokens, ctx) {
  let pos = 0;
  const olhar = () => tokens[pos]?.t;
  const pegar = () => tokens[pos++];
  // Parêntese esquecido é aceito no fim de uma parte, como o resto do app: "(1+2" vale "(1+2)".
  const fimDeParte = (t) => t === undefined || t === "⁄" || t === "⟧" || t === "=";

  function soma() {
    let r = termo();
    while (olhar() === "+" || olhar() === "−") {
      const operador = pegar().t;
      const b = termo();
      r = operador === "+" ? rSoma(r, b) : rSub(r, b);
    }
    return r;
  }

  function termo() {
    let r = unario();
    while (olhar() === "×" || olhar() === "÷" || olhar() === "/") {
      const operador = pegar().t;
      const b = unario();
      r = operador === "×" ? rMul(r, b) : rDiv(r, b, ctx);
    }
    return r;
  }

  // O menos vem DEPOIS da potência: −2^2 = −4 (igual à calculadora comum).
  function unario() {
    if (olhar() === "−") {
      pegar();
      return rNeg(unario());
    }
    return potencia();
  }

  function potencia() {
    let r = atomo();
    for (;;) {
      if (olhar() === "²") r = (pegar(), rPotencia(r, 2, ctx));
      else if (olhar() === "⁻¹") r = (pegar(), rPotencia(r, -1, ctx));
      else break;
    }
    if (olhar() === "^") {
      pegar();
      r = rPotencia(r, expoenteInteiro(unario()), ctx);
    }
    return r;
  }

  function atomo() {
    const token = pegar();
    if (!token) falhar(ERRO);
    if (token.t === "num") return constante(lerNumero(token.v));
    if (token.t === "x") {
      ctx.usaX = true;
      return VARIAVEL;
    }
    if (token.t === "(") {
      const r = soma();
      if (olhar() === ")") pegar();
      else if (!fimDeParte(olhar())) falhar(ERRO);
      return r;
    }
    if (token.t === "⟦") {   // fração empilhada: ⟦cima ⁄ baixo⟧
      const cima = soma();
      if (pegar()?.t !== "⁄") falhar(ERRO);
      const baixo = soma();
      if (pegar()?.t !== "⟧") falhar(ERRO);
      return rDiv(cima, baixo, ctx);
    }
    return falhar(ERRO);
  }

  const esquerda = soma();
  if (pegar()?.t !== "=") falhar(ERRO);
  const direita = soma();
  if (pos < tokens.length) falhar(ERRO);
  return { esquerda, direita };
}

// ---------------------------------------------------------------- resolver

/**
 * Resolve uma equação como "⟦1⁄2×x⟧=50" ou "x²−5×x+6=0" (símbolos das teclas do app).
 * Devolve { raizes: [...] } (1 ou 2, em ordem crescente) ou { erro: "mensagem curta para o LCD" }.
 * Cada raiz é { exata: { n, d } } (fração, n com sinal) ou { aprox: número } (irracional, ex.: √2).
 */
export function resolver(expressao) {
  if (!expressao.includes("=")) return { erro: "FALTA O =" };
  const ctx = { restricoes: [], usaX: false };
  try {
    const { esquerda, direita } = lerEquacao(tokenizar(expressao), ctx);
    if (!ctx.usaX) return { erro: "FALTA x" };

    // esquerda = direita  ->  P(x) = 0  (P = cima da diferença; o baixo só pode "proibir" valores de x)
    let P = pSub(pMul(esquerda.n, direita.d), pMul(direita.n, esquerda.d));
    const g = pMdc(P, pMul(esquerda.d, direita.d));
    if (grau(g) > 0) P = pDivisao(P, g).q;

    const ordem = grau(P);
    if (ordem < 0) return { erro: "QUALQUER x" };    // 0 = 0: toda conta serve
    if (ordem === 0) return { erro: "SEM SOLUÇÃO" };   // 5 = 0: nenhuma
    if (ordem > 2) return { erro: GRAU_ALTO };

    const candidatas = ordem === 1 ? raizDePrimeiroGrau(P) : raizesDeSegundoGrau(P);
    if (candidatas.erro) return candidatas;

    // Descarta o que zera um denominador: em (x²−1)/(x−1) = 2 a "resposta" x = 1 não existe.
    const validas = candidatas.raizes.filter((r) => !zeraAlgumDenominador(r, ctx.restricoes));
    return validas.length ? { raizes: validas } : { erro: "SEM SOLUÇÃO" };
  } catch (e) {
    if (e instanceof ErroEq) return { erro: e.message };
    throw e;   // um erro de programação não deve virar "ERRO" calado
  }
}

const raizDePrimeiroGrau = ([c0, c1]) => ({ raizes: [{ exata: fDiv(fNeg(c0), c1) }] });

function raizesDeSegundoGrau([c, b, a]) {
  const delta = fSub(fMul(b, b), fMul(fr(4n), fMul(a, c)));   // b² − 4ac
  const sinal = fSinal(delta);
  if (sinal < 0) return { erro: "SEM RAIZ REAL" };
  const doisA = fMul(fr(2n), a);
  if (sinal === 0) return { raizes: [{ exata: fDiv(fNeg(b), doisA) }] };

  const raizDelta = raizDeFracao(delta);
  if (raizDelta) {
    // delta quadrado perfeito: as duas raízes são frações exatas
    const raizes = [fSub(fNeg(b), raizDelta), fSoma(fNeg(b), raizDelta)].map((m) => ({ exata: fDiv(m, doisA) }));
    return { raizes: raizes.sort((p, q) => fSinal(fSub(p.exata, q.exata))) };
  }

  // Irracional: usa a forma que evita subtrair números quase iguais (perderia casas decimais)
  const B = fParaNumero(b);
  const q = -(B + (B >= 0 ? 1 : -1) * Math.sqrt(fParaNumero(delta))) / 2;
  const duas = [q / fParaNumero(a), fParaNumero(c) / q].sort((p, r) => p - r);
  return { raizes: duas.map((aprox) => ({ aprox })) };
}

function zeraAlgumDenominador(raiz, restricoes) {
  return restricoes.some((R) => {
    if (raiz.exata) return fEhZero(pAvaliar(R, raiz.exata));
    const { valor, escala } = pAvaliarNumero(R, raiz.aprox);
    return Math.abs(valor) <= 1e-9 * Math.max(1, escala);
  });
}
