// Recorte da foto de perfil no navegador, sem a dependência
// expo-image-manipulator (que o projeto não instala).
// Usa canvas: mesmo resultado do caminho nativo (recorte quadrado + 600px).

const TAMANHO_SAIDA = 600;

function carregarImagem(uri) {
  return new Promise((resolve, reject) => {
    const imagem = new Image();

    imagem.crossOrigin = "anonymous";
    imagem.onload = () => resolve(imagem);
    imagem.onerror = () => reject(new Error("Não foi possível abrir a imagem."));
    imagem.src = uri;
  });
}

/**
 * @param {string} uri        imagem original (data URL ou URL)
 * @param {object} recorte    { origemX, origemY, largura, altura } em pixels da imagem
 * @returns {Promise<string>} data URL JPEG
 */
export async function recortarParaDataUrl(uri, recorte) {
  const imagem = await carregarImagem(uri);

  const canvas = document.createElement("canvas");
  canvas.width = TAMANHO_SAIDA;
  canvas.height = TAMANHO_SAIDA;

  const contexto = canvas.getContext("2d");

  contexto.drawImage(
    imagem,
    recorte.origemX,
    recorte.origemY,
    recorte.largura,
    recorte.altura,
    0,
    0,
    TAMANHO_SAIDA,
    TAMANHO_SAIDA
  );

  return canvas.toDataURL("image/jpeg", 0.85);
}

export default recortarParaDataUrl;
