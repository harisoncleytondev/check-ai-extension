document.getElementById("btn-start").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (tab.url.startsWith("chrome://")) {
    alert("Não é possível executar nesta página.");
    return;
  }

  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: startSelection,
  });
});

function startSelection() {
  document.body.style.userSelect = "none";
  document.body.style.cursor = "crosshair";

  let startX = 0;
  let startY = 0;

  const box = document.createElement("div");

  box.style.position = "fixed";
  box.style.border = "2px dashed red";
  box.style.background = "rgba(255,0,0,0.15)";
  box.style.zIndex = "999999";
  box.style.pointerEvents = "none";

  document.body.appendChild(box);

  const status = document.createElement("div");
  status.style.position = "fixed";
  status.style.top = "50%";
  status.style.left = "50%";
  status.style.transform = "translate(-50%, -50%)";
  status.style.background = "#111";
  status.style.color = "#fff";
  status.style.padding = "25px 40px";
  status.style.fontSize = "22px";
  status.style.borderRadius = "12px";
  status.style.zIndex = "9999999";
  status.style.boxShadow = "0 0 20px rgba(0,0,0,0.4)";
  status.innerText = "Selecione uma área da página";

  document.body.appendChild(status);

  function setStatus(msg) {
    status.innerText = msg;
  }

  function mouseDown(e) {
    startX = e.clientX;
    startY = e.clientY;

    document.addEventListener("mousemove", mouseMove);
    document.addEventListener("mouseup", mouseUp);
  }

  function mouseMove(e) {
    const width = e.clientX - startX;
    const height = e.clientY - startY;

    box.style.left = startX + "px";
    box.style.top = startY + "px";
    box.style.width = width + "px";
    box.style.height = height + "px";
  }

  async function mouseUp() {
    document.removeEventListener("mousemove", mouseMove);
    document.removeEventListener("mouseup", mouseUp);

    document.body.style.userSelect = "";
    document.body.style.cursor = "";

    const rect = box.getBoundingClientRect();
    const images = document.querySelectorAll("img");

    let selectedImage = null;

    for (const img of images) {
      const r = img.getBoundingClientRect();

      const inside =
        r.left >= rect.left &&
        r.right <= rect.right &&
        r.top >= rect.top &&
        r.bottom <= rect.bottom;

      if (!inside) continue;

      if (img.naturalWidth >= 200 && img.naturalHeight >= 200) {
        selectedImage = img;
        break;
      }
    }

    if (!selectedImage) {
      setStatus("Nenhuma imagem encontrada");
      box.remove();
      setTimeout(() => status.remove(), 3000);
      return;
    }

    setStatus("Processando imagem...");

    try {
      const blob = await fetch(selectedImage.src).then((r) => r.blob());

      const formData = new FormData();
      formData.append("file", blob, "image.jpg");

      console.log("Multipart enviado:");

      for (let pair of formData.entries()) {
        console.log(pair[0], pair[1]);
      }

      const buffer = await blob.arrayBuffer();
      const binary = new Uint8Array(buffer);

      console.log("BINÁRIO DA IMAGEM:");
      console.log(binary);

      //   Apenas para teste visual (Irá ser alterado assim que o backend estiver pronto) -- inicio
      await new Promise((r) => setTimeout(r, 1500));

      const backendResult = true;

      if (backendResult) {
        selectedImage.style.outline = "5px solid green";
        setStatus("Fake news encontrada!");
      } else {
        selectedImage.style.outline = "5px solid red";
        setStatus("Imagem verdadeira!");
      }

      //   Apenas para teste visual (Irá ser alterado assim que o backend estiver pronto) -- final
    } catch (err) {
      console.error(err);
      setStatus("Erro ao processar imagem");
    }

    box.remove();

    setTimeout(() => {
      status.remove();
    }, 4000);
  }

  document.addEventListener("mousedown", mouseDown, { once: true });
}
