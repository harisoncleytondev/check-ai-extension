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

  const style = document.createElement("style");
  style.id = "fake-news-scanner-styles";
  style.innerHTML = `
    @keyframes scan-laser {
      0% { top: 0%; opacity: 0; }
      10% { opacity: 1; }
      90% { opacity: 1; }
      100% { top: 100%; opacity: 0; }
    }
    @keyframes fn-slide-up {
      0% { bottom: -50px; opacity: 0; }
      100% { bottom: 30px; opacity: 1; }
    }
    .fn-scanner-overlay {
      position: absolute;
      z-index: 10000000;
      background: rgba(255, 0, 0, 0.1);
      outline: 2px solid #ff0000;
      pointer-events: none;
      overflow: hidden;
      box-shadow: 0 0 20px rgba(255,0,0,0.5);
    }
    .fn-scanner-laser {
      position: absolute;
      left: 0;
      width: 100%;
      height: 3px;
      background: #ff0000;
      box-shadow: 0 0 15px 5px rgba(255, 0, 0, 0.8);
      animation: scan-laser 2s ease-in-out infinite;
    }
    .fn-blocker {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(0, 0, 0, 0.85);
      z-index: 9999999;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      color: white;
      font-family: system-ui, sans-serif;
      pointer-events: all;
    }
    /* Classe genérica para os popups (sucesso e erro) */
    .fn-toast-popup {
      position: fixed;
      bottom: 30px;
      left: 50%;
      transform: translateX(-50%);
      color: white;
      padding: 16px 32px;
      border-radius: 50px;
      font-family: system-ui, sans-serif;
      font-size: 16px;
      font-weight: 600;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.4);
      z-index: 10000002;
      animation: fn-slide-up 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
      pointer-events: none;
      display: flex;
      align-items: center;
      gap: 10px;
    }
  `;
  document.head.appendChild(style);

  const box = document.createElement("div");
  box.style.position = "fixed";
  box.style.border = "2px dashed red";
  box.style.background = "rgba(255,0,0,0.15)";
  box.style.zIndex = "10000001";
  box.style.pointerEvents = "none";
  document.body.appendChild(box);

  let scannerOverlay = null;
  let pageBlocker = null;

  function mouseDown(e) {
    startX = e.clientX;
    startY = e.clientY;
    document.addEventListener("mousemove", mouseMove);
    document.addEventListener("mouseup", mouseUp);
  }

  function mouseMove(e) {
    const width = e.clientX - startX;
    const height = e.clientY - startY;
    box.style.left = (width < 0 ? e.clientX : startX) + "px";
    box.style.top = (height < 0 ? e.clientY : startY) + "px";
    box.style.width = Math.abs(width) + "px";
    box.style.height = Math.abs(height) + "px";
  }

  function showToast(message, bgColor, icon) {
    const toastPopup = document.createElement("div");
    toastPopup.className = "fn-toast-popup";
    toastPopup.style.background = bgColor;
    toastPopup.innerHTML = `<span>${icon}</span> ${message}`;
    document.body.appendChild(toastPopup);

    setTimeout(() => {
      toastPopup.style.transition = "opacity 0.5s ease, transform 0.5s ease";
      toastPopup.style.opacity = "0";
      toastPopup.style.transform = "translate(-50%, 20px)";

      setTimeout(() => {
        toastPopup.remove();
        const injectedStyle = document.getElementById(
          "fake-news-scanner-styles",
        );
        if (injectedStyle) injectedStyle.remove();
      }, 500);
    }, 4000);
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

      const intersect = !(
        r.right < rect.left ||
        r.left > rect.right ||
        r.bottom < rect.top ||
        r.top > rect.bottom
      );

      if (!intersect) continue;

      if (img.naturalWidth >= 200 && img.naturalHeight >= 200) {
        selectedImage = img;
        break;
      }
    }

    box.remove();

    if (!selectedImage) {
      alert("Nenhuma imagem adequada encontrada na área selecionada.");
      cleanUp();
      return;
    }

    pageBlocker = document.createElement("div");
    pageBlocker.className = "fn-blocker";
    pageBlocker.innerHTML = `
      <h2 style="color: #ff4d4d; margin-bottom: 10px; font-size: 28px; text-transform: uppercase; letter-spacing: 2px;">Analisando imagem...</h2>
      <p style="font-size: 18px; opacity: 0.8;">Por favor, não feche ou recarregue esta página.</p>
    `;
    document.body.appendChild(pageBlocker);

    const imgRect = selectedImage.getBoundingClientRect();

    scannerOverlay = document.createElement("div");
    scannerOverlay.className = "fn-scanner-overlay";
    scannerOverlay.style.top = imgRect.top + window.scrollY + "px";
    scannerOverlay.style.left = imgRect.left + window.scrollX + "px";
    scannerOverlay.style.width = imgRect.width + "px";
    scannerOverlay.style.height = imgRect.height + "px";

    const laser = document.createElement("div");
    laser.className = "fn-scanner-laser";

    scannerOverlay.appendChild(laser);
    document.body.appendChild(scannerOverlay);

    try {
      const imgSrc = selectedImage.currentSrc || selectedImage.src;
      const blob = await fetch(imgSrc).then((r) => r.blob());

      const formData = new FormData();
      formData.append("img", blob, "image.jpg");

      const API_URL = "https://vps.harisoncleyton.tech/checai";

      const startResponse = await fetch(`${API_URL}/start-check`, {
        method: "POST",
        body: formData,
      });

      if (!startResponse.ok) {
        throw new Error("Erro ao iniciar");
      }

      const { job_id } = await startResponse.json();

      while (true) {
        const checkResponse = await fetch(`${API_URL}/check/${job_id}`);

        if (!checkResponse.ok) {
          throw new Error("Erro na consulta");
        }

        const data = await checkResponse.json();

        if (data.status === "processing") {
          await new Promise((resolve) => setTimeout(resolve, 3000));
          continue;
        }

        if (data.status === "done") {
          console.log(data);
          const renderedRect = selectedImage.getBoundingClientRect();
          const finalWidth = renderedRect.width + "px";
          const finalHeight = renderedRect.height + "px";

          cleanUp(false);

          if (data.result === false) {
            selectedImage.removeAttribute("srcset");
            selectedImage.removeAttribute("sizes");

            selectedImage.src =
              "https://i.ibb.co/Sw4pNMqG/FAKE-NEWS-chec-AI.png";
            selectedImage.style.outline = "5px solid red";

            showToast("Fake News detectada na imagem!", "#dc3545", "⚠️");

            const injectedStyle = document.getElementById(
              "fake-news-scanner-styles",
            );
            if (injectedStyle) injectedStyle.remove();
          } else {
            selectedImage.style.outline = "5px solid #00ff00";
            showToast(
              "Imagem verificada: Nenhuma manipulação detectada!",
              "#28a745",
              "✅",
            );
          }

          selectedImage.style.width = finalWidth;
          selectedImage.style.height = finalHeight;
          selectedImage.style.minWidth = finalWidth;
          selectedImage.style.maxWidth = finalWidth;
          selectedImage.style.minHeight = finalHeight;
          selectedImage.style.maxHeight = finalHeight;
          selectedImage.style.objectFit = "cover";
          selectedImage.style.objectPosition = "center";
          break;
        }
      }
    } catch (err) {
      console.error(err);
      cleanUp(false);
      showToast(
        "O sistema não conseguiu encontrar nada na imagem.",
        "#dc3545",
        "❌",
      );
    }
  }

  function cleanUp(removeCss = true) {
    if (scannerOverlay) scannerOverlay.remove();
    if (pageBlocker) pageBlocker.remove();

    if (removeCss) {
      const injectedStyle = document.getElementById("fake-news-scanner-styles");
      if (injectedStyle) injectedStyle.remove();
    }
  }

  document.addEventListener("mousedown", mouseDown, { once: true });
}
