chrome.action.onClicked.addListener(async (tab) => {
  // Capture visible part of tab
  chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
    if (dataUrl) {
      // Inject annotator into the page
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: openAnnotator,
        args: [dataUrl]
      });
    }
  });
});

function openAnnotator(screenshotData) {
  // Create overlay
  const overlay = document.createElement("div");
  overlay.id = "sna-overlay";
  overlay.style.position = "fixed";
  overlay.style.top = 0;
  overlay.style.left = 0;
  overlay.style.width = "100vw";
  overlay.style.height = "100vh";
  overlay.style.background = "rgba(0,0,0,0.8)";
  overlay.style.zIndex = 999999999;
  overlay.style.display = "flex";
  overlay.style.alignItems = "center";
  overlay.style.justifyContent = "center";

  // Create canvas container
  const container = document.createElement("div");
  container.style.position = "relative";

  // Canvas
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const img = new Image();
  img.onload = () => {
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
  };
  img.src = screenshotData;
  container.appendChild(canvas);

  // Toolbar
  const toolbar = document.createElement("div");
  toolbar.style.position = "absolute";
  toolbar.style.top = "-50px";
  toolbar.style.left = "0";
  toolbar.style.display = "flex";
  toolbar.style.gap = "8px";

  const tools = [
    { name: "Arrow", action: () => setTool("arrow") },
    { name: "Rect", action: () => setTool("rect") },
    { name: "Highlight", action: () => setTool("highlight") },
    { name: "Blur", action: () => setTool("blur") },
    { name: "Text", action: () => setTool("text") },
    { name: "Save", action: saveImage },
    { name: "Exit", action: () => overlay.remove() }
  ];

  tools.forEach(t => {
    const btn = document.createElement("button");
    btn.textContent = t.name;
    btn.style.padding = "6px 10px";
    btn.style.cursor = "pointer";
    btn.onclick = t.action;
    toolbar.appendChild(btn);
  });

  container.appendChild(toolbar);
  overlay.appendChild(container);
  document.body.appendChild(overlay);

  // Tool logic
  let currentTool = null;
  let startX, startY;

  function setTool(tool) {
    currentTool = tool;
  }

  canvas.addEventListener("mousedown", (e) => {
    const rect = canvas.getBoundingClientRect();
    startX = e.clientX - rect.left;
    startY = e.clientY - rect.top;

    if (currentTool === "text") {
      const text = prompt("Enter text:");
      if (text) {
        ctx.fillStyle = "yellow";
        ctx.font = "20px sans-serif";
        ctx.fillText(text, startX, startY);
      }
      return;
    }
  });

  canvas.addEventListener("mouseup", (e) => {
    if (!currentTool || currentTool === "text") return;

    const rect = canvas.getBoundingClientRect();
    const endX = e.clientX - rect.left;
    const endY = e.clientY - rect.top;

    ctx.strokeStyle = "red";
    ctx.fillStyle = "rgba(255,255,0,0.4)";
    ctx.lineWidth = 3;

    switch (currentTool) {
      case "arrow":
        drawArrow(startX, startY, endX, endY);
        break;
      case "rect":
        ctx.strokeRect(startX, startY, endX - startX, endY - startY);
        break;
      case "highlight":
        ctx.fillRect(startX, startY, endX - startX, endY - startY);
        break;
      case "blur":
        blurArea(startX, startY, endX - startX, endY - startY);
        break;
    }
  });

  function drawArrow(fromX, fromY, toX, toY) {
    const headlen = 10;
    const dx = toX - fromX;
    const dy = toY - fromY;
    const angle = Math.atan2(dy, dx);
    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.lineTo(toX - headlen * Math.cos(angle - Math.PI / 6),
               toY - headlen * Math.sin(angle - Math.PI / 6));
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headlen * Math.cos(angle + Math.PI / 6),
               toY - headlen * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
  }

  function blurArea(x, y, w, h) {
    const imgData = ctx.getImageData(x, y, w, h);
    const pixels = imgData.data;
    const blurSize = 4;
    for (let i = 0; i < pixels.length; i += 4) {
      const avg = (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
      pixels[i] = pixels[i + 1] = pixels[i + 2] = avg;
    }
    ctx.putImageData(imgData, x, y);
  }

  function saveImage() {
    const link = document.createElement("a");
    link.download = "screenshot.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }
}
