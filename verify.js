const THRESHOLD = 0.48; // lower = stricter
const SAMPLES = 5;
const video = $('video'), btn = $('start'), camera = $('camera');
const session = getSession();
const user = session && getUsers()[session.email];
let stream = null;

if (!user) logout();
else $('step').textContent = user.face ? 'Confirm it is you' : 'Step 2 of 2';

// 72 lines around the camera; index 0 is on the right, going clockwise
const TICKS = 72;
const ticks = Array.from({ length: TICKS }, (_, i) => {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  Object.entries({ x1: 278, y1: 150, x2: 294, y2: 150 }).forEach(([k, v]) => line.setAttribute(k, v));
  line.setAttribute('transform', `rotate(${i * 360 / TICKS} 150 150)`);
  $('ring').appendChild(line);
  return line;
});
const fill = i => ticks[i].classList.add('on');
const fillTo = part => ticks.forEach((_, i) => i < part * TICKS && fill((i + TICKS * 3 / 4) % TICKS));
const clearRing = () => ticks.forEach(t => t.classList.remove('on'));

// Left/right and up/down position of the nose within the face
function pose(f) {
  const p = f.landmarks.positions, eyes = (p[36].y + p[45].y) / 2;
  return { x: yaw(f), y: (p[30].y - eyes) / (p[8].y - eyes) };
}

// Registration: move your head in a circle until the ring is full
async function circle() {
  status('Look straight at the camera');
  let start = null;
  const end = Date.now() + 45000;
  while (Date.now() < end) {
    const f = await look(false);
    if (f) {
      const now = pose(f);
      if (!start) {
        if (Math.abs(now.x - 0.5) < 0.08) start = now;
      } else {
        status('Move your head slowly to complete the circle');
        const dx = (start.x - now.x) / 0.11, dy = (now.y - start.y) / 0.07; // mirrored, like the preview
        if (Math.hypot(dx, dy) > 1) {
          const at = Math.round(Math.atan2(dy, dx) / (2 * Math.PI) * TICKS);
          for (let k = -6; k <= 6; k++) fill((at + k + TICKS) % TICKS);
        }
        if (ticks.filter(t => t.classList.contains('on')).length >= TICKS * 0.85) return fillTo(1);
      }
    }
    await sleep(60);
  }
  throw new Error('Scan not completed. Try again.');
}

const status = t => $('status').textContent = t;
const sleep = ms => new Promise(r => setTimeout(r, ms));

// The models are inside lib/models.js, so this works offline and by double-clicking the file
const bytes = name => Uint8Array.from(atob(window.MODEL_FILES[name]), c => c.charCodeAt(0));
async function loadModel(net, name) {
  const manifest = JSON.parse(new TextDecoder().decode(bytes(name + '-weights_manifest.json')));
  const specs = manifest.flatMap(group => group.weights);
  net.loadFromWeightMap(faceapi.tf.io.decodeWeights(bytes(name + '.bin').buffer, specs));
}

(async () => {
  try {
    await faceapi.tf.ready();
    await loadModel(faceapi.nets.tinyFaceDetector, 'tiny_face_detector_model');
    await loadModel(faceapi.nets.faceLandmark68Net, 'face_landmark_68_model');
    await loadModel(faceapi.nets.faceRecognitionNet, 'face_recognition_model');
    btn.disabled = false;
    status('Ready');
  } catch (e) {
    console.error(e);
    status('Could not load: ' + e.message);
  }
})();

const options = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.55 });

// Returns one well-placed face, or null with a message telling the user why
async function look(withDescriptor) {
  let task = faceapi.detectAllFaces(video, options()).withFaceLandmarks();
  if (withDescriptor) task = task.withFaceDescriptors();
  const faces = await task;
  if (!faces.length) { status('No face found'); return null; }
  if (faces.length > 1) { status('Only one person, please'); return null; }
  const f = faces[0], box = f.detection.box, w = video.videoWidth, h = video.videoHeight;
  const visible = Math.min(w, h * (video.clientWidth / video.clientHeight)); // width left after cropping
  if (box.width < visible * 0.3) { status('Move closer'); return null; }
  if (box.width > visible * 0.85) { status('Move back a little'); return null; }
  if (Math.abs(box.x + box.width / 2 - w / 2) > visible * 0.18) { status('Centre your face'); return null; }
  return f;
}

// 0.5 means facing forward; higher means turned to the person's left
function yaw(f) {
  const p = f.landmarks.positions;
  return (p[30].x - p[0].x) / (p[16].x - p[0].x);
}

async function waitFor(test, message, seconds = 20) {
  const end = Date.now() + seconds * 1000;
  let hits = 0;
  while (Date.now() < end) {
    const f = await look(false);
    if (f) {
      status(message);
      hits = test(yaw(f)) ? hits + 1 : 0;
      if (hits >= 2) return;
    } else hits = 0;
    await sleep(80);
  }
  throw new Error('Timed out. Try again.');
}

async function capture() {
  const list = [], end = Date.now() + 20000;
  while (list.length < SAMPLES) {
    if (Date.now() > end) throw new Error('Could not read your face. Try better light.');
    const f = await look(true);
    if (f && Math.abs(yaw(f) - 0.5) < 0.09) {
      list.push(f.descriptor);
      status('Hold still');
      fillTo(list.length / SAMPLES);
    }
    await sleep(120);
  }
  return list[0].map((_, i) => list.reduce((sum, d) => sum + d[i], 0) / list.length);
}

function stopCamera() {
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
}

btn.addEventListener('click', async () => {
  btn.disabled = true;
  camera.className = 'scanner';
  clearRing();
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera needs HTTPS or localhost');
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    video.srcObject = stream;
    await video.play();

    clearRing();
    if (user.face) {
      // Log in: one quick head turn, then match
      await waitFor(y => Math.abs(y - 0.5) < 0.08, 'Look straight at the camera');
      const left = Math.random() < 0.5;
      await waitFor(y => left ? y > 0.64 : y < 0.36, `Turn your head ${left ? 'left' : 'right'}`);
    } else {
      await circle();
      status('First scan complete');
      await sleep(900);
      clearRing();
    }
    await waitFor(y => Math.abs(y - 0.5) < 0.08, 'Face the camera');
    const face = await capture();

    if (user.face) {
      if (faceapi.euclideanDistance(face, user.face) > THRESHOLD) throw new Error('Face does not match this account');
    } else {
      // one face, one account
      const taken = Object.values(getUsers()).some(u => u.face && faceapi.euclideanDistance(face, u.face) <= THRESHOLD);
      if (taken) throw new Error('This face already has an account');
      saveUser({ ...user, face });
    }
    setSession(user.email, true);
    fillTo(1);
    camera.classList.add('pass');
    status(user.face ? 'Verified' : 'Face verification complete');
    await sleep(1400);
    stopCamera();
    location.replace('dashboard.html');
  } catch (e) {
    stopCamera();
    camera.classList.add('fail');
    status(e.name === 'NotAllowedError' ? 'Camera permission was blocked'
         : e.name === 'NotFoundError' ? 'No camera found' : e.message);
    btn.disabled = false;
    btn.textContent = 'Try again';
  }
});
$('cancel').addEventListener('click', e => { e.preventDefault(); stopCamera(); logout(); });
addEventListener('pagehide', stopCamera);
