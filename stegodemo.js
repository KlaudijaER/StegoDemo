/* =========================
    1. GET HTML ELEMENTS
    ========================= */
const encodeTab = document.getElementById("encodeTab");
const decodeTab = document.getElementById("decodeTab");

const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");

const canvasBox = document.getElementById("canvasBox");
const canvas = document.getElementById("imageCanvas");
const ctx = canvas.getContext("2d");

const messageArea = document.getElementById("messageArea");
const secretMessage = document.getElementById("secretMessage");
const charCount = document.getElementById("charCount");

const encodeButton = document.getElementById("encodeButton");
const decodeButton = document.getElementById("decodeButton");
const downloadButton = document.getElementById("downloadButton");

const statusMessage = document.getElementById("statusMessage");
const decodeResult = document.getElementById("decodeResult");
const decodedText = document.getElementById("decodedText");

/* =========================
    2. APP SETTINGS
    ========================= */
const END_MARKER = "<<<END>>>";
const MAX_IMAGE_WIDTH = 900;
const MAX_IMAGE_HEIGHT = 620;

let imageIsLoaded = false;
let imageHasSecretMessage = false;

/* =========================
    3. SMALL HELPER FUNCTIONS
    ========================= */
function showMessage(text, type = "normal") {
    statusMessage.textContent = "● " + text;
    statusMessage.className = "status " + type;
}

function showDecodeResult(message) {
    decodedText.textContent = message;
    decodeResult.classList.add("show");
}

function hideDecodeResult() {
    decodedText.textContent = "";
    decodeResult.classList.remove("show");
}

function resetAfterNewImage() {
    imageHasSecretMessage = false;
    downloadButton.disabled = true;
    hideDecodeResult();
    showMessage("Ready when you are.");
}

function clearCanvas() {
    canvas.width = 0;
    canvas.height = 0;
    canvasBox.classList.remove("show");
}

/* =========================
    4. SWITCH BETWEEN TABS
    ========================= */
function switchToEncode() {
    encodeTab.classList.add("active");
    decodeTab.classList.remove("active");

    messageArea.classList.remove("hidden");
    encodeButton.classList.remove("hidden");
    downloadButton.classList.remove("hidden");
    decodeButton.classList.add("hidden");

    resetWholeTool();
}

function switchToDecode() {
    decodeTab.classList.add("active");
    encodeTab.classList.remove("active");

    messageArea.classList.add("hidden");
    encodeButton.classList.add("hidden");
    downloadButton.classList.add("hidden");
    decodeButton.classList.remove("hidden");

    resetWholeTool();
}

function resetWholeTool() {
    imageIsLoaded = false;
    imageHasSecretMessage = false;
    fileInput.value = "";
    secretMessage.value = "Write the message you want to hide...";
    charCount.textContent = secretMessage.value.length + " chars";
    downloadButton.disabled = true;
    hideDecodeResult();
    clearCanvas();
    showMessage("Ready when you are.");
}

/* =========================
    5. LOAD IMAGE
    ========================= */
function loadImageFile(file) {
    if (!file || !file.type.startsWith("image/")) {
    showMessage("Please choose a PNG or JPG image.", "error");
    return;
    }

    const reader = new FileReader();

    reader.onload = function () {
    const image = new Image();

    image.onload = function () {
        drawImageOnCanvas(image);
        imageIsLoaded = true;
        canvasBox.classList.add("show");
        resetAfterNewImage();
    };

    image.src = reader.result;
    };

    reader.readAsDataURL(file);
}

function drawImageOnCanvas(image) {
    const size = getResizedImageSize(image.width, image.height);

    canvas.width = size.width;
    canvas.height = size.height;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
}

function getResizedImageSize(originalWidth, originalHeight) {
    const scale = Math.min(
    MAX_IMAGE_WIDTH / originalWidth,
    MAX_IMAGE_HEIGHT / originalHeight,
    1
    );

    return {
    width: Math.round(originalWidth * scale),
    height: Math.round(originalHeight * scale)
    };
}

/* =========================
    6. TEXT AND BINARY CONVERSION
    ========================= */
function textToBinary(text) {
    const textWithEnding = text + END_MARKER;
    let binaryText = "";

    for (let letter of textWithEnding) {
    const characterCode = letter.charCodeAt(0);
    const binaryLetter = characterCode.toString(2).padStart(8, "0");
    binaryText += binaryLetter;
    }

    return binaryText;
}

function binaryToText(binaryText) {
    let decodedMessage = "";

    for (let i = 0; i < binaryText.length; i += 8) {
    const byte = binaryText.slice(i, i + 8);

    if (byte.length < 8) {
        return null;
    }

    const characterCode = parseInt(byte, 2);
    decodedMessage += String.fromCharCode(characterCode);

    if (decodedMessage.endsWith(END_MARKER)) {
        return decodedMessage.replace(END_MARKER, "");
    }
    }

    return null;
}

/* =========================
    7. ENCODE MESSAGE INTO IMAGE
    ========================= */
function encodeMessage() {
    if (!imageIsLoaded) {
    showMessage("Upload an image before encoding.", "error");
    return;
    }

    const message = secretMessage.value.trim();

    if (message === "") {
    showMessage("Type a secret message first.", "error");
    return;
    }

    const binaryMessage = textToBinary(message);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const availableBits = getImageCapacity(pixels);

    if (binaryMessage.length > availableBits) {
    showMessage("Message is too long for this image.", "error");
    return;
    }

    hideBinaryMessageInPixels(binaryMessage, pixels);
    ctx.putImageData(imageData, 0, 0);

    imageHasSecretMessage = true;
    downloadButton.disabled = false;
    showMessage("Done — your message was hidden in the image.", "success");
}

function getImageCapacity(pixels) {
    const numberOfPixels = pixels.length / 4;
    const redGreenBlueChannels = 3;
    return numberOfPixels * redGreenBlueChannels;
}

function hideBinaryMessageInPixels(binaryMessage, pixels) {
    let bitNumber = 0;

    for (let pixelStart = 0; pixelStart < pixels.length; pixelStart += 4) {
    // Every pixel has 4 values: red, green, blue, alpha.
    // We only hide data in red, green, and blue.
    for (let colour = 0; colour < 3; colour++) {
        if (bitNumber >= binaryMessage.length) {
        return;
        }

        const currentBit = Number(binaryMessage[bitNumber]);
        pixels[pixelStart + colour] = setLastBit(pixels[pixelStart + colour], currentBit);
        bitNumber++;
    }
    }
}

function setLastBit(number, bit) {
    // If bit is 0, make the number even.
    // If bit is 1, make the number odd.
    return (number & 254) | bit;
}

/* =========================
    8. DECODE MESSAGE FROM IMAGE
    ========================= */
function decodeMessage() {
    if (!imageIsLoaded) {
    showMessage("Upload an image before decoding.", "error");
    return;
    }

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const binaryMessage = readLastBitsFromPixels(pixels);
    const message = binaryToText(binaryMessage);

    if (message === null) {
    hideDecodeResult();
    showMessage("No hidden message found in this image.", "error");
    return;
    }

    showDecodeResult(message || "(empty message)");
    showMessage("Done — your hidden message was decoded.", "success");
}

function readLastBitsFromPixels(pixels) {
    let binaryText = "";

    for (let pixelStart = 0; pixelStart < pixels.length; pixelStart += 4) {
    binaryText += pixels[pixelStart] & 1;       // red
    binaryText += pixels[pixelStart + 1] & 1;   // green
    binaryText += pixels[pixelStart + 2] & 1;   // blue

    // Stop early if we already found the ending marker.
    if (binaryToText(binaryText) !== null) {
        return binaryText;
    }
    }

    return binaryText;
}

/* =========================
    9. DOWNLOAD IMAGE
    ========================= */
function downloadImage() {
    if (!imageHasSecretMessage) {
    return;
    }

    const link = document.createElement("a");
    link.download = "steganography-output.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
}

/* =========================
    10. BUTTONS AND EVENTS
    ========================= */
encodeTab.addEventListener("click", switchToEncode);
decodeTab.addEventListener("click", switchToDecode);

encodeButton.addEventListener("click", encodeMessage);
decodeButton.addEventListener("click", decodeMessage);
downloadButton.addEventListener("click", downloadImage);

secretMessage.addEventListener("input", function () {
    charCount.textContent = secretMessage.value.length + " chars";
});

fileInput.addEventListener("change", function () {
    loadImageFile(fileInput.files[0]);
});

dropzone.addEventListener("dragover", function (event) {
    event.preventDefault();
    dropzone.classList.add("dragover");
});

dropzone.addEventListener("dragleave", function () {
    dropzone.classList.remove("dragover");
});

dropzone.addEventListener("drop", function (event) {
    event.preventDefault();
    dropzone.classList.remove("dragover");
    loadImageFile(event.dataTransfer.files[0]);
});