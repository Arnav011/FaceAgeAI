(() => {
  "use strict";

  const MODEL_URL = "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights";
  const $ = (id) => document.getElementById(id);

  const video = $("video");
  const canvas = $("captureCanvas");
  const stage = document.querySelector(".camera-stage");
  const startButton = $("startCamera");
  const captureButton = $("takePhoto");
  const retakeButton = $("retake");
  const estimateButton = $("estimate");
  const cameraStatus = $("cameraStatus");
  const modelStatus = $("modelStatus");
  const genderSelect = $("gender");

  let stream = null;
  let captured = false;
  let modelsReady = false;

  function setStatus(node, message) { node.textContent = message; }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus(cameraStatus, "Camera access needs a secure HTTPS page (or localhost) and a supported browser.");
      return;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 540 } },
        audio: false
      });
      video.srcObject = stream;
      await video.play();
      stage.classList.add("live");
      captureButton.disabled = false;
      startButton.textContent = "Camera enabled";
      startButton.disabled = true;
      setStatus(cameraStatus, "Camera is on. Position your face in the frame, then take a selfie.");
    } catch (error) {
      const message = error.name === "NotAllowedError"
        ? "Camera permission was denied. Allow camera access in your browser settings and try again."
        : "Could not start the camera. Check that no other app is using it, then try again.";
      setStatus(cameraStatus, message);
    }
  }

  function stopCamera() {
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null;
    video.srcObject = null;
    stage.classList.remove("live");
    startButton.disabled = false;
    startButton.textContent = "Enable camera";
    captureButton.disabled = true;
  }

  function takePhoto() {
    if (!video.videoWidth || !video.videoHeight) {
      setStatus(cameraStatus, "The camera is still starting. Please wait a moment.");
      return;
    }
    const maxWidth = 640;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const context = canvas.getContext("2d", { willReadFrequently: true });
    context.save();
    context.translate(canvas.width, 0);
    context.scale(-1, 1);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    context.restore();

    captured = true;
    stopCamera();
    captureButton.hidden = true;
    retakeButton.hidden = false;
    estimateButton.disabled = false;
    setStatus(cameraStatus, "Selfie captured in this browser only. Nothing has been uploaded.");
    setStatus(modelStatus, "Ready when you are. Tap “Estimate my age” to run the model on this device.");
  }

  async function loadModels() {
    if (modelsReady) return;
    if (!window.faceapi) throw new Error("The AI library did not load. Check your internet connection and reload the page.");
    setStatus(modelStatus, "Downloading AI model files… This may take a little while on the first visit.");
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.ageGenderNet.loadFromUri(MODEL_URL)
    ]);
    modelsReady = true;
  }

  async function estimateAge() {
    if (!captured) return;
    estimateButton.disabled = true;
    estimateButton.textContent = "Analysing on this device…";
    try {
      await loadModels();
      setStatus(modelStatus, "Analysing your selfie locally. Your image is not being sent anywhere.");
      const detection = await faceapi
        .detectSingleFace(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.45 }))
        .withAgeAndGender();

      if (!detection) {
        throw new Error("No clear face was detected. Try another selfie with your face well lit and looking toward the camera.");
      }

      // The model also returns a gender prediction; it is intentionally ignored.
      // Gender shown below comes only from the viewer's optional self-selection.
      const estimatedAge = Math.max(0, Math.min(100, Math.round(detection.age)));
      $("ageValue").textContent = String(estimatedAge);
      const selectedGender = genderSelect.value;
      $("genderResult").textContent = selectedGender
        ? `Gender (self-reported): ${selectedGender}`
        : "Gender: not provided";
      $("resultEmpty").hidden = true;
      $("resultContent").hidden = false;
      setStatus(modelStatus, "Done. The selfie remains in this browser and will be cleared when you leave or retake.");
      estimateButton.textContent = "Estimate again";
      estimateButton.disabled = false;
    } catch (error) {
      setStatus(modelStatus, error.message || "Something went wrong while analysing the image.");
      estimateButton.textContent = "Try again";
      estimateButton.disabled = false;
    }
  }

  startButton.addEventListener("click", startCamera);
  captureButton.addEventListener("click", takePhoto);
  retakeButton.addEventListener("click", () => {
    captured = false;
    canvas.width = 0;
    canvas.height = 0;
    $("resultEmpty").hidden = false;
    $("resultContent").hidden = true;
    captureButton.hidden = false;
    retakeButton.hidden = true;
    estimateButton.disabled = true;
    estimateButton.textContent = "Estimate my age";
    setStatus(modelStatus, "Take a new selfie to get another estimate.");
    startCamera();
  });
  estimateButton.addEventListener("click", estimateAge);
  genderSelect.addEventListener("change", () => {
    if (!$("resultContent").hidden) {
      $("genderResult").textContent = genderSelect.value
        ? `Gender (self-reported): ${genderSelect.value}`
        : "Gender: not provided";
    }
  });

  window.addEventListener("pagehide", stopCamera);
})();
