// main.js — ponto de entrada.
//
// TEMPORÁRIO (passo 2, visual estático): permite ver cada estado pela URL
//   index.html?modo=aberta     |   index.html?modo=fechada
//   index.html?fundo=1         -> fundo cinza, só para avaliar sombras e contornos
// A máquina de estados de verdade (estado.js) entra no passo 3.

const parametros = new URLSearchParams(location.search);
const dex = document.getElementById("dex");

const modo = parametros.get("modo");
if (modo === "aberta" || modo === "fechada") {
  dex.dataset.modo = modo;
}

if (parametros.get("fundo")) {
  document.documentElement.classList.add("dev-fundo");
}
