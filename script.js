const video = document.querySelector("#camera-video");
const cameraFrame = document.querySelector("#camera-frame");
const cameraButton = document.querySelector("#camera-button");
const stopCameraButton = document.querySelector("#stop-camera-button");
const cameraIndicator = document.querySelector("#camera-indicator");
const cameraLabel = document.querySelector("#camera-label");
const cameraHelp = document.querySelector("#camera-help");
const cameraError = document.querySelector("#camera-error");
const gestureEmoji = document.querySelector("#gesture-emoji");
const gestureLabel = document.querySelector("#gesture-label");
const playButton = document.querySelector("#play-button");
const playButtonLabel = document.querySelector("#play-button-label");
const computerEmoji = document.querySelector("#computer-emoji");
const computerCaption = document.querySelector("#computer-caption");
const resultMessage = document.querySelector("#result-message");

const moves = {
  rock: { emoji: "✊", label: "Rock" },
  paper: { emoji: "✋", label: "Paper" },
  scissors: { emoji: "✌️", label: "Scissors" },
};
const moveNames = Object.keys(moves);
const scores = { player: 0, tie: 0, computer: 0 };

let hands;
let stream;
let animationFrame;
let processingFrame = false;
let detectedMove = null;
let hasHand = false;

function showError(message) {
  cameraError.textContent = message;
  cameraError.hidden = false;
}

function setGesture(move) {
  detectedMove = move;
  if (move) {
    gestureEmoji.textContent = moves[move].emoji;
    gestureLabel.textContent = moves[move].label;
    playButton.disabled = false;
    playButtonLabel.textContent = "Play this move";
  } else {
    gestureEmoji.textContent = hasHand ? "🤔" : "👋";
    gestureLabel.textContent = hasHand ? "Try rock, paper, or scissors" : "Show your hand";
    playButton.disabled = true;
    playButtonLabel.textContent = hasHand ? "Show a game move" : "Waiting for your hand";
  }
}

function classifyHand(landmarks) {
  // Finger tips above their middle joints count as extended in the mirrored preview.
  const extended = [
    landmarks[8].y < landmarks[6].y - 0.025,
    landmarks[12].y < landmarks[10].y - 0.025,
    landmarks[16].y < landmarks[14].y - 0.025,
    landmarks[20].y < landmarks[18].y - 0.025,
  ];

  if (extended.every((finger) => !finger)) return "rock";
  if (extended.every(Boolean)) return "paper";
  if (extended[0] && extended[1] && !extended[2] && !extended[3]) return "scissors";
  return null;
}

function handleResults(results) {
  const hand = results.multiHandLandmarks?.[0];
  hasHand = Boolean(hand);
  setGesture(hand ? classifyHand(hand) : null);
}

async function processFrames() {
  if (!stream || !video.videoWidth) return;
  if (!processingFrame) {
    processingFrame = true;
    try {
      await hands.send({ image: video });
    } catch (error) {
      stopCamera();
      showError(`Couldn't process the camera image: ${error.message}`);
      return;
    } finally {
      processingFrame = false;
    }
  }
  animationFrame = requestAnimationFrame(processFrames);
}

async function startCamera() {
  cameraButton.disabled = true;
  cameraError.hidden = true;
  cameraHelp.textContent = "Connecting to your camera…";
  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Camera access requires a secure connection (HTTPS or localhost) and a supported browser.");
    }
    if (!window.Hands) {
      throw new Error("The hand-tracking library could not load. Check your internet connection and try again.");
    }
    hands = new window.Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
    });
    hands.setOptions({
      maxNumHands: 1,
      modelComplexity: 1,
      minDetectionConfidence: 0.65,
      minTrackingConfidence: 0.6,
    });
    hands.onResults(handleResults);

    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
    });
    video.srcObject = stream;
    await video.play();

    cameraFrame.classList.add("is-live");
    cameraIndicator.classList.add("is-live");
    cameraLabel.textContent = "CAMERA ON";
    cameraButton.hidden = true;
    stopCameraButton.hidden = false;
    cameraHelp.textContent = "Hold your hand in view and show a move.";
    setGesture(null);
    animationFrame = requestAnimationFrame(processFrames);
  } catch (error) {
    stopCamera();
    if (error.name === "NotAllowedError" || error.name === "SecurityError") {
      showError("Camera permission was blocked. Allow camera access in your browser settings, then try again.");
    } else if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") {
      showError("No camera was found. Connect a camera and try again.");
    } else {
      showError(error.message || "Couldn't start the camera. Please try again.");
    }
    cameraHelp.textContent = "Your camera stays on this device and is not recorded.";
  } finally {
    cameraButton.disabled = false;
  }
}

function stopCamera() {
  cancelAnimationFrame(animationFrame);
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  video.srcObject = null;
  cameraFrame.classList.remove("is-live");
  cameraIndicator.classList.remove("is-live");
  cameraLabel.textContent = "CAMERA OFF";
  cameraButton.hidden = false;
  stopCameraButton.hidden = true;
  cameraButton.disabled = false;
  cameraHelp.textContent = "Allow camera access when your browser asks.";
  hasHand = false;
  setGesture(null);
}

function playRound() {
  if (!detectedMove) return;

  const playerMove = detectedMove;
  const computerMove = moveNames[Math.floor(Math.random() * moveNames.length)];
  const playerLabel = moves[playerMove].label;
  const computerLabel = moves[computerMove].label;
  computerEmoji.textContent = moves[computerMove].emoji;
  computerEmoji.classList.remove("is-revealed");
  void computerEmoji.offsetWidth;
  computerEmoji.classList.add("is-revealed");
  computerCaption.textContent = `Computer chose ${computerLabel.toLowerCase()}`;
  resultMessage.classList.remove("is-win", "is-lose", "is-tie");

  if (playerMove === computerMove) {
    scores.tie += 1;
    resultMessage.textContent = `It's a tie! You both chose ${playerLabel.toLowerCase()}.`;
    resultMessage.classList.add("is-tie");
  } else if (
    (playerMove === "rock" && computerMove === "scissors") ||
    (playerMove === "paper" && computerMove === "rock") ||
    (playerMove === "scissors" && computerMove === "paper")
  ) {
    scores.player += 1;
    resultMessage.textContent = `You win! ${playerLabel} beats ${computerLabel.toLowerCase()}.`;
    resultMessage.classList.add("is-win");
  } else {
    scores.computer += 1;
    resultMessage.textContent = `Computer wins! ${computerLabel} beats your ${playerLabel.toLowerCase()}.`;
    resultMessage.classList.add("is-lose");
  }

  document.querySelector("#player-score").textContent = scores.player;
  document.querySelector("#tie-score").textContent = scores.tie;
  document.querySelector("#computer-score").textContent = scores.computer;
}

function resetScore() {
  scores.player = 0;
  scores.tie = 0;
  scores.computer = 0;
  document.querySelector("#player-score").textContent = "0";
  document.querySelector("#tie-score").textContent = "0";
  document.querySelector("#computer-score").textContent = "0";
  computerEmoji.textContent = "🤖";
  computerCaption.textContent = "Waiting for your move";
  resultMessage.textContent = "Make a fist, open your palm, or hold up two fingers.";
  resultMessage.classList.remove("is-win", "is-lose", "is-tie");
}

cameraButton.addEventListener("click", startCamera);
stopCameraButton.addEventListener("click", stopCamera);
playButton.addEventListener("click", playRound);
document.querySelector("#reset-button").addEventListener("click", resetScore);
window.addEventListener("pagehide", stopCamera);
