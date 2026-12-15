// config.js — configurações do app, salvas no localStorage.
//
// Regra do projeto: ler o localStorage SEMPRE dentro de try/catch e, se falhar
// (modo privado, dado corrompido...), voltar aos valores padrão.

const CHAVE = "numdex.config";

export const padrao = {
  abaAtiva: true,          // false: minimizar só fecha a capa
  lado: "esquerda",        // MVP: só 'esquerda' (outras bordas = bônus)
  pos: 50,                 // posição da aba ao longo da borda, em %
  autoMin: 0,              // segundos sem uso até minimizar (0 = desligado)
  mostrarResultado: true,  // mostra o último resultado na aba
  modoPainel: "HIST",      // 'HIST' | 'SCI' | 'TUTO' | 'ANIM' | 'CONFIG'
  atalho: "Ctrl+Alt+Space",
  exibicao: "decimal",     // 'decimal' | 'fracao': botão DEC/FRAC do LCD (a última escolha fica salva)
  economiaRam: true,       // parado, pede ao WebView2 para usar menos memória (memoria.js)
  angulo: "DEG",           // 'DEG' | 'RAD': sin/cos/tan do modo SCI em graus ou radianos
};

// Chaves que só aceitam alguns valores (o tipo certo não basta: "abc" também é string).
const VALORES_ACEITOS = { exibicao: ["decimal", "fracao"], angulo: ["DEG", "RAD"] };

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE) ?? "{}");
    const config = { ...padrao };
    // Só aceita chaves conhecidas e do mesmo tipo do padrão (dado estranho é ignorado).
    for (const chave of Object.keys(padrao)) {
      if (typeof salvo[chave] !== typeof padrao[chave]) continue;
      if (VALORES_ACEITOS[chave] && !VALORES_ACEITOS[chave].includes(salvo[chave])) continue;
      config[chave] = salvo[chave];
    }
    return config;
  } catch {
    return { ...padrao };
  }
}

let atual = carregar();
const ouvintes = [];

/** Configuração atual (somente leitura: para mudar, use definir). */
export const config = () => atual;

export function definir(chave, valor) {
  atual = { ...atual, [chave]: valor };
  try {
    localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    // sem localStorage: a mudança vale só até fechar o app
  }
  ouvintes.forEach((f) => f(chave, valor));
}

/** Chama f(chave, valor) sempre que uma configuração mudar. */
export const aoMudar = (f) => ouvintes.push(f);
