"use strict";

const templateId = "snow-post";
const tr = (zh,en) => window.AndyLibrary?.t(zh,en) || en;
let photoRequest = 0;
const avatars = [
  { id: "holly", name: "Holly", column: 0, row: 0 },
  { id: "robin", name: "Robin", column: 1, row: 0 },
  { id: "noel", name: "Noel", column: 0, row: 1 },
  { id: "ivy", name: "Ivy", column: 1, row: 1 },
];

const card = document.querySelector("#postcard");
const cardContext = card.getContext("2d");
const greeting = document.querySelector("#greeting");
const status = document.querySelector("#status");
const downloadButton = document.querySelector("#download");
const replyLink = document.querySelector("#reply-link");
const manualCopy = document.querySelector("#manual-copy");
const manualLink = document.querySelector("#manual-link");
const photoInput = document.querySelector("#photo-input");
const cropPanel = document.querySelector("#crop-panel");
const cropPreview = document.querySelector("#crop-preview");
const cropContext = cropPreview.getContext("2d");
const cropZoom = document.querySelector("#crop-zoom");
const cropReset = document.querySelector("#crop-reset");
const serif = '"Iowan Old Style", Baskerville, Georgia, serif';
const CROP_SIZE = 298;
const customAvatar = { id: "custom", name: "You" };

let chosen = avatars[0];
let scene;
let portraitAtlas;
let cropState = { image: null, zoom: 1, offsetX: 0, offsetY: 0 };
let cropDrag = null;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = url;
  });
}

function drawPortrait(context, avatar, x, y, size) {
  if (avatar.id === customAvatar.id && cropState.image) {
    context.drawImage(cropPreview, x, y, size, size);
    return;
  }

  const cellWidth = portraitAtlas.naturalWidth / 2;
  const cellHeight = portraitAtlas.naturalHeight / 2;
  const inset = 4;
  context.drawImage(
    portraitAtlas,
    avatar.column * cellWidth + inset, avatar.row * cellHeight + inset,
    cellWidth - inset * 2, cellHeight - inset * 2,
    x, y, size, size,
  );
}

function stampOutline(width, height) {
  const outline = new Path2D();
  outline.moveTo(0, 0);
  const edges = [[0, 0, width, 0], [width, 0, width, height], [width, height, 0, height], [0, height, 0, 0]];
  for (const [x, y, endX, endY] of edges) {
    const length = Math.hypot(endX - x, endY - y);
    const dx = (endX - x) / length;
    const dy = (endY - y) / length;
    for (let offset = 15; offset < length - 8; offset += 15) {
      outline.lineTo(x + dx * (offset - 5), y + dy * (offset - 5));
      outline.quadraticCurveTo(
        x + dx * offset - dy * 10, y + dy * offset + dx * 10,
        x + dx * (offset + 5), y + dy * (offset + 5),
      );
    }
    outline.lineTo(endX, endY);
  }
  outline.closePath();
  return outline;
}

const stamp = stampOutline(340, 384);

function drawStamp(context, avatar) {
  context.save();
  context.translate(821, 938);
  context.rotate(-0.088);
  context.translate(-170, -192);
  context.shadowColor = "#020c12b8";
  context.shadowBlur = 30;
  context.shadowOffsetY = 12;
  context.fillStyle = "#f2e4ca";
  context.fill(stamp);
  context.shadowColor = "transparent";

  context.strokeStyle = "#98665c";
  context.lineWidth = 1.5;
  context.strokeRect(15, 15, 310, 354);
  drawPortrait(context, avatar, 21, 21, 298);

  context.fillStyle = "#512d2b";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = `italic 31px ${serif}`;
  context.fillText(avatar.name, 170, 344);
  context.restore();
}

function renderCrop() {
  const image = cropState.image;
  if (!image) return;
  const cover = Math.max(CROP_SIZE / image.naturalWidth, CROP_SIZE / image.naturalHeight);
  const scale = cover * cropState.zoom;
  const maxX = Math.max(0, (image.naturalWidth * scale - CROP_SIZE) / 2);
  const maxY = Math.max(0, (image.naturalHeight * scale - CROP_SIZE) / 2);
  cropState.offsetX = Math.min(maxX, Math.max(-maxX, cropState.offsetX));
  cropState.offsetY = Math.min(maxY, Math.max(-maxY, cropState.offsetY));

  cropContext.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
  cropContext.save();
  cropContext.fillStyle = "#10212b";
  cropContext.fillRect(0, 0, CROP_SIZE, CROP_SIZE);
  cropContext.translate(CROP_SIZE / 2 + cropState.offsetX, CROP_SIZE / 2 + cropState.offsetY);
  cropContext.scale(scale, scale);
  cropContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);
  cropContext.restore();

  if (chosen.id !== customAvatar.id) {
    const selectedPreset = document.querySelector('input[name="face"]:checked');
    if (selectedPreset) selectedPreset.checked = false;
    chosen = customAvatar;
  }
  renderCard();
}

function resetCrop() {
  cropState.zoom = 1;
  cropState.offsetX = 0;
  cropState.offsetY = 0;
  cropZoom.value = "1";
  renderCrop();
}

function loadCustomPhoto(file) {
  if (!file) return;
  const request = ++photoRequest;
  if (!file.type.startsWith("image/")) {
    status.textContent = tr("请选择图片文件。","Choose an image file to use your own photo.");
    return;
  }

  status.textContent = tr("正在读取照片…","Loading your photo…");
  const reader = new FileReader();
  reader.onerror = () => {
    if (request !== photoRequest) return;
    status.textContent = tr("照片无法读取，请尝试另一张。","The photo could not be read. Try another image.");
  };
  reader.onload = () => {
    if (request !== photoRequest) return;
    const image = new Image();
    image.onload = () => {
      if (request !== photoRequest) return;
      cropState = { image, zoom: 1, offsetX: 0, offsetY: 0 };
      cropZoom.value = "1";
      cropPanel.hidden = false;
      renderCrop();
      status.textContent = tr("照片已就绪，可拖动调整邮票内的位置。","Your photo is ready. Drag to position it in the stamp.");
    };
    image.onerror = () => {
      if (request !== photoRequest) return;
      status.textContent = tr("照片无法加载，请尝试另一张。","The photo could not be loaded. Try another image.");
    };
    image.src = String(reader.result);
  };
  reader.readAsDataURL(file);
  photoInput.value = "";
}

function endCropDrag() {
  cropDrag = null;
}

cropPreview.addEventListener("pointerdown", (event) => {
  if (!cropState.image) return;
  const rect = cropPreview.getBoundingClientRect();
  if (!rect.width) return;
  event.preventDefault();
  cropPreview.setPointerCapture(event.pointerId);
  cropDrag = {
    pointerId: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    offsetX: cropState.offsetX,
    offsetY: cropState.offsetY,
    factor: CROP_SIZE / rect.width,
  };
});

cropPreview.addEventListener("pointermove", (event) => {
  if (!cropDrag || cropDrag.pointerId !== event.pointerId) return;
  cropState.offsetX = cropDrag.offsetX + (event.clientX - cropDrag.x) * cropDrag.factor;
  cropState.offsetY = cropDrag.offsetY + (event.clientY - cropDrag.y) * cropDrag.factor;
  renderCrop();
});

cropPreview.addEventListener("keydown", event => {
  if (!cropState.image || !["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)) return;
  event.preventDefault();
  const delta=event.shiftKey?20:5;
  if(event.key==="ArrowLeft")cropState.offsetX-=delta;
  if(event.key==="ArrowRight")cropState.offsetX+=delta;
  if(event.key==="ArrowUp")cropState.offsetY-=delta;
  if(event.key==="ArrowDown")cropState.offsetY+=delta;
  renderCrop();
});
cropPreview.addEventListener("pointerup", endCropDrag);
cropPreview.addEventListener("pointercancel", endCropDrag);
cropZoom.addEventListener("input", () => {
  cropState.zoom = Number(cropZoom.value) || 1;
  renderCrop();
});
cropReset.addEventListener("click", resetCrop);
photoInput.addEventListener("change", () => {
  loadCustomPhoto(photoInput.files?.[0]);
});

function drawMessage(context, note) {
  const words = note.trim().split(/\s+/);
  const phrase = words.join(" ");
  const maxWidth = 896;
  context.fillStyle = "#fff1da";
  context.font = `italic 61px ${serif}`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  if (words.length === 1 || context.measureText(phrase).width <= maxWidth) {
    context.fillText(phrase, 540, 1289, maxWidth);
    return;
  }

  let split = 1;
  let bestWidth = Infinity;
  for (let point = 1; point < words.length; point++) {
    const left = words.slice(0, point).join(" ");
    const right = words.slice(point).join(" ");
    const widerLine = Math.max(context.measureText(left).width, context.measureText(right).width);
    if (widerLine < bestWidth) {
      split = point;
      bestWidth = widerLine;
    }
  }

  context.fillText(words.slice(0, split).join(" "), 540, 1253, maxWidth);
  context.fillText(words.slice(split).join(" "), 540, 1321, maxWidth);
}

function renderCard() {
  if (!scene) return;
  const context = cardContext;
  context.drawImage(scene, 0, 0, card.width, card.height);

  const shade = context.createLinearGradient(0, 1060, 0, card.height);
  shade.addColorStop(0, "#07171d00");
  shade.addColorStop(0.58, "#06131de0");
  shade.addColorStop(1, "#06131df7");
  context.fillStyle = shade;
  context.fillRect(0, 1060, card.width, card.height - 1060);

  context.strokeStyle = "#e5cfa59c";
  context.lineWidth = 2.5;
  context.strokeRect(33, 33, 1014, 1374);
  context.strokeStyle = "#e5cfa553";
  context.lineWidth = 1;
  context.strokeRect(45, 45, 990, 1350);

  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  context.fillStyle = "#e9ce9f";
  context.font = "600 25px sans-serif";
  context.fillText("N O R T H   P O L E   P O S T", 540, 115);
  context.fillStyle = "#fff0d4";
  context.font = `italic 143px ${serif}`;
  context.fillText("Merry", 535, 256, 868);
  context.font = `600 143px ${serif}`;
  context.fillText("Christmas", 536, 388, 930);

  drawStamp(context, chosen);
  drawMessage(context, greeting.value.trim() || greeting.defaultValue);
  card.setAttribute("aria-label", `Snow Post Christmas card preview featuring ${chosen.name}`);
}

function mountPortraits() {
  const picker = document.querySelector("#faces");
  for (const avatar of avatars) {
    const option = document.createElement("label");
    option.className = "face-option";
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "face";
    radio.value = avatar.id;
    radio.checked = avatar === chosen;
    radio.addEventListener("change", () => {
      chosen = avatar;
      renderCard();
    });

    const tile = document.createElement("span");
    tile.className = "face-tile";
    const thumbnail = document.createElement("canvas");
    thumbnail.width = 160;
    thumbnail.height = 160;
    thumbnail.setAttribute("aria-hidden", "true");
    drawPortrait(thumbnail.getContext("2d"), avatar, 0, 0, 160);
    const name = document.createElement("span");
    name.textContent = avatar.name;
    tile.append(thumbnail, name);
    option.append(radio, tile);
    picker.append(option);
  }
}

const locationURL = new URL(window.location.href);
const requestedRound = Number(locationURL.searchParams.get("round"));
const isReply = locationURL.searchParams.get("template") === templateId
  && Number.isSafeInteger(requestedRound) && requestedRound >= 2 && requestedRound < Number.MAX_SAFE_INTEGER;
const round = isReply ? requestedRound : 1;
if (isReply) {
  const title = document.querySelector("#page-title");
  title.dataset.zh = "寄一张贺卡回去";
  title.dataset.en = "Make one to send back";
  title.textContent = tr(title.dataset.zh,title.dataset.en);
  document.title = "North Pole Post | Make one to send back";
}

const replyURL = new URL(locationURL);
replyURL.hash = "";
replyURL.search = "";
replyURL.searchParams.set("template", templateId);
replyURL.searchParams.set("round", String(round + 1));
replyLink.href = replyURL.href;

const isFilePreview = locationURL.protocol === "file:";
const copyableLink = isFilePreview ? `index.html${replyURL.search}` : replyURL.href;
if (isFilePreview) {
  const help = document.querySelector(".reply-help");
  help.dataset.zh = "本地文件只能复制相对链接。通过 HTTP 打开页面可复制完整链接。";
  help.dataset.en = "File preview copies a relative link. Open the page over HTTP to copy a full reply link.";
  help.textContent = tr(help.dataset.zh,help.dataset.en);
}

document.querySelector("#copy-reply").addEventListener("click", async () => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(copyableLink);
      manualCopy.hidden = true;
      status.textContent = isFilePreview ? tr("相对回赠链接已复制。","Relative reply link copied.") : tr("回赠链接已复制。","Reply link copied.");
      return;
    } catch {
      // The selectable field also works where browser clipboard access is unavailable.
    }
  }

  manualCopy.hidden = false;
  manualLink.value = copyableLink;
  manualLink.focus();
  manualLink.select();
  status.textContent = tr("请复制选中的回赠链接。","Copy the selected reply link.");
});

downloadButton.addEventListener("click", () => {
  downloadButton.disabled = true;
  const filename = `${templateId}-${chosen.id}.png`;
  card.toBlob((png) => {
    downloadButton.disabled = false;
    if (!png) {
      status.textContent = tr("无法生成 PNG，请重试。","The PNG could not be made. Try downloading again.");
      return;
    }

    const url = URL.createObjectURL(png);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = tr("PNG 已开始下载。","PNG download started.");
  }, "image/png");
});


async function start() {
  try {
    [scene, portraitAtlas] = await Promise.all([
      loadImage(postcardImages.scene),
      loadImage(postcardImages.portraits),
    ]);
    mountPortraits();
    renderCard();
    greeting.addEventListener("input", renderCard);
    downloadButton.disabled = false;
  } catch {
    status.textContent = tr("贺卡图案无法加载，请刷新重试。","The card artwork could not load. Reload the page to try again.");
  }
}

start();
