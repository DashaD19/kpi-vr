'use strict';

let gl;
let surface;
let sphere;
let webcamQuad;
let trackballRotator;
let magnetometerClient;
let spatialAudio;

let surfaceProgram;
let surfaceVertexAttrib;
let surfaceMvpUniform;
let surfaceColorUniform;
let surfaceDepthBiasUniform;

let quadProgram;
let quadPositionAttrib;
let quadTexCoordAttrib;
let quadTextureUniform;

let convergenceDistance = 5.0;
let eyeSeparation = 0.18;
let fieldOfViewDegrees = 60;
let nearClippingDistance = 0.5;
const farClippingDistance = 50.0;

const modelViewDistance = -3.0;
const wireframeDepthBias = -0.0008;
const filledShadeFactor = 0.35;

const sphereOrbitRadius = 1.7;
const sphereColor = [1.0, 0.65, 0.4];

let manualAzimuthRadians = 0.0;
let manualAzimuthActive = false;

function getSourceAzimuthRadians() {
    if (manualAzimuthActive) {
        return manualAzimuthRadians;
    }
    if (magnetometerClient.smoothedHeadingRadians !== null) {
        return magnetometerClient.smoothedHeadingRadians;
    }
    return manualAzimuthRadians;
}

function buildSurfaceModelView() {
    const trackball = trackballRotator.getViewMatrix();
    const initialTilt = m4.axisRotation([0.707, 0.707, 0], 0.7);
    const tilted = m4.multiply(initialTilt, trackball);
    return m4.multiply(m4.translation(0, 0, modelViewDistance), tilted);
}

function buildSphereModelView(azimuthRadians) {
    const surfaceModelView = buildSurfaceModelView();
    const orbitX = sphereOrbitRadius * Math.cos(azimuthRadians);
    const orbitY = sphereOrbitRadius * Math.sin(azimuthRadians);
    const orbitTranslation = m4.translation(orbitX, orbitY, 0);
    return m4.multiply(surfaceModelView, orbitTranslation);
}

function drawSurfacePass(eyeShift, projection, color) {
    const surfaceModelView = buildSurfaceModelView();
    const eyeSurface = m4.multiply(eyeShift, surfaceModelView);
    const surfaceMvp = m4.multiply(projection, eyeSurface);

    gl.useProgram(surfaceProgram);
    surface.bindPositions(surfaceVertexAttrib);
    gl.uniformMatrix4fv(surfaceMvpUniform, false, surfaceMvp);

    const filledColor = [color[0] * filledShadeFactor, color[1] * filledShadeFactor, color[2] * filledShadeFactor];
    gl.uniform3fv(surfaceColorUniform, filledColor);
    gl.uniform1f(surfaceDepthBiasUniform, 0.0);
    surface.drawFilled();

    gl.uniform3fv(surfaceColorUniform, color);
    gl.uniform1f(surfaceDepthBiasUniform, wireframeDepthBias);
    surface.drawWireframe();

    const azimuth = getSourceAzimuthRadians();
    const sphereModelView = buildSphereModelView(azimuth);
    const eyeSphere = m4.multiply(eyeShift, sphereModelView);
    const sphereMvp = m4.multiply(projection, eyeSphere);
    gl.uniformMatrix4fv(surfaceMvpUniform, false, sphereMvp);
    gl.uniform1f(surfaceDepthBiasUniform, 0.0);
    const sphereTint = [
        sphereColor[0] * (0.4 + 0.6 * color[0]),
        sphereColor[1] * (0.4 + 0.6 * color[1]),
        sphereColor[2] * (0.4 + 0.6 * color[2])
    ];
    gl.uniform3fv(surfaceColorUniform, sphereTint);
    sphere.bindPositions(surfaceVertexAttrib);
    sphere.drawFilled();
}

function drawWebcam() {
    gl.useProgram(quadProgram);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(quadTextureUniform, 0);
    webcamQuad.uploadFrame();
    webcamQuad.draw(quadPositionAttrib, quadTexCoordAttrib);
}

function draw() {
    gl.colorMask(true, true, true, true);
    gl.clearColor(0.0, 0.0, 0.0, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    drawWebcam();
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    const aspectRatio = gl.canvas.width / gl.canvas.height;
    const stereoCamera = new StereoCamera(
        convergenceDistance,
        eyeSeparation,
        aspectRatio,
        fieldOfViewDegrees * Math.PI / 180,
        nearClippingDistance,
        farClippingDistance
    );

    const left = stereoCamera.applyLeftFrustum();
    gl.colorMask(true, false, false, false);
    drawSurfacePass(left.eyeShift, left.projection, [1.0, 0.0, 0.0]);

    gl.clear(gl.DEPTH_BUFFER_BIT);

    const right = stereoCamera.applyRightFrustum();
    gl.colorMask(false, true, true, false);
    drawSurfacePass(right.eyeShift, right.projection, [0.0, 1.0, 1.0]);

    gl.colorMask(true, true, true, true);
}

function refreshSensorReadout() {
    const headingValue = document.getElementById('headingValue');
    const sensorError = document.getElementById('sensorError');

    const headingDegrees = magnetometerClient.getHeadingDegrees();
    if (headingDegrees === null) {
        headingValue.textContent = '—';
    } else {
        headingValue.textContent = headingDegrees.toFixed(1) + '°';
    }
    sensorError.textContent = magnetometerClient.connectionError;
}

function refreshAzimuthReadout() {
    const azimuth = getSourceAzimuthRadians();
    const degrees = ((azimuth * 180 / Math.PI) + 360) % 360;
    document.getElementById('azimuthValue').textContent = degrees.toFixed(0) + '°';
}

function refreshSpatialAudio() {
    if (!spatialAudio) {
        return;
    }
    const azimuth = getSourceAzimuthRadians();
    const audioX = sphereOrbitRadius * Math.sin(azimuth);
    const audioZ = -sphereOrbitRadius * Math.cos(azimuth);
    spatialAudio.setSourcePosition(audioX, 0, audioZ);
}

function animate() {
    draw();
    refreshSensorReadout();
    refreshAzimuthReadout();
    refreshSpatialAudio();
    requestAnimationFrame(animate);
}

function bindSlider(elementId, valueDisplayId, suffix, setter) {
    const slider = document.getElementById(elementId);
    const display = document.getElementById(valueDisplayId);
    const formatted = function(rawValue) {
        return parseFloat(rawValue).toFixed(2) + suffix;
    };
    display.textContent = formatted(slider.value);
    slider.addEventListener('input', function() {
        setter(parseFloat(slider.value));
        display.textContent = formatted(slider.value);
    });
}

async function startWebcam() {
    const videoElement = document.createElement('video');
    videoElement.autoplay = true;
    videoElement.muted = true;
    videoElement.playsInline = true;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        videoElement.srcObject = stream;
        await new Promise(function(resolve) {
            videoElement.onloadedmetadata = function() { resolve(); };
        });
        await videoElement.play();
        webcamQuad.attachVideo(videoElement);
    } catch (error) {
        document.getElementById('webcamError').textContent =
            'Webcam unavailable: ' + error.message + ' (serve over HTTPS or localhost and allow camera access).';
    }
}

function bindSensorControls() {
    const ipInput = document.getElementById('phoneIp');
    const portInput = document.getElementById('phonePort');
    const connectButton = document.getElementById('connectSensor');

    connectButton.addEventListener('click', function() {
        magnetometerClient.connect(ipInput.value.trim(), portInput.value.trim());
    });
}

function bindAudioControls() {
    const audioElement = document.getElementById('songPlayer');
    spatialAudio = new SpatialAudio(audioElement);

    const playButton = document.getElementById('playPauseButton');
    const updatePlayLabel = function() {
        playButton.textContent = spatialAudio.isPlaying() ? 'Pause' : 'Play';
    };
    playButton.addEventListener('click', function() {
        if (spatialAudio.isPlaying()) {
            spatialAudio.pause();
            updatePlayLabel();
        } else {
            spatialAudio.play().then(updatePlayLabel).catch(function(error) {
                document.getElementById('audioError').textContent =
                    'Cannot play audio: ' + error.message + ' (check that song.mp3 is present).';
            });
        }
    });
    audioElement.addEventListener('ended', updatePlayLabel);
    audioElement.addEventListener('pause', updatePlayLabel);
    audioElement.addEventListener('play', updatePlayLabel);

    const filterCheckbox = document.getElementById('filterToggle');
    filterCheckbox.addEventListener('change', function() {
        spatialAudio.setFilterEnabled(filterCheckbox.checked);
    });
}

function bindAzimuthControls() {
    const slider = document.getElementById('manualAzimuth');
    const useManualCheckbox = document.getElementById('useManualAzimuth');
    slider.addEventListener('input', function() {
        manualAzimuthRadians = parseFloat(slider.value) * Math.PI / 180;
    });
    useManualCheckbox.addEventListener('change', function() {
        manualAzimuthActive = useManualCheckbox.checked;
    });

    window.addEventListener('keydown', function(event) {
        const tag = event.target && event.target.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') {
            return;
        }
        if (event.key === 'ArrowLeft') {
            manualAzimuthActive = true;
            useManualCheckbox.checked = true;
            manualAzimuthRadians -= 5 * Math.PI / 180;
            slider.value = (manualAzimuthRadians * 180 / Math.PI).toString();
        } else if (event.key === 'ArrowRight') {
            manualAzimuthActive = true;
            useManualCheckbox.checked = true;
            manualAzimuthRadians += 5 * Math.PI / 180;
            slider.value = (manualAzimuthRadians * 180 / Math.PI).toString();
        }
    });
}

function init() {
    const canvas = document.getElementById('webglCanvas');
    gl = canvas.getContext('webgl');
    if (!gl) {
        document.getElementById('webcamError').textContent = 'WebGL is not supported in this browser.';
        return;
    }

    surfaceProgram = buildProgram(gl, surfaceVertexShader, surfaceFragmentShader);
    surfaceVertexAttrib = gl.getAttribLocation(surfaceProgram, 'aVertexPosition');
    surfaceMvpUniform = gl.getUniformLocation(surfaceProgram, 'uModelViewProjection');
    surfaceColorUniform = gl.getUniformLocation(surfaceProgram, 'uColor');
    surfaceDepthBiasUniform = gl.getUniformLocation(surfaceProgram, 'uDepthBias');

    quadProgram = buildProgram(gl, quadVertexShader, quadFragmentShader);
    quadPositionAttrib = gl.getAttribLocation(quadProgram, 'aVertexPosition');
    quadTexCoordAttrib = gl.getAttribLocation(quadProgram, 'aTexCoord');
    quadTextureUniform = gl.getUniformLocation(quadProgram, 'uVideoTexture');

    surface = new Surface(gl);
    sphere = new Sphere(gl);
    webcamQuad = new WebcamQuad(gl);
    magnetometerClient = new MagnetometerClient();

    trackballRotator = new TrackballRotator(canvas, null, 0);

    bindSlider('eyeSeparation', 'eyeSeparationValue', '', function(v) { eyeSeparation = v; });
    bindSlider('fieldOfView', 'fieldOfViewValue', '°', function(v) { fieldOfViewDegrees = v; });
    bindSlider('nearClipping', 'nearClippingValue', '', function(v) { nearClippingDistance = v; });
    bindSlider('convergence', 'convergenceValue', '', function(v) { convergenceDistance = v; });
    bindSensorControls();
    bindAudioControls();
    bindAzimuthControls();

    startWebcam();
    animate();
}

window.addEventListener('load', init);
