'use strict';

let gl;
let surface;
let webcamQuad;
let trackballRotator;
let magnetometerClient;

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

function buildModelView() {
    const trackball = trackballRotator.getViewMatrix();
    const initialTilt = m4.axisRotation([0.707, 0.707, 0], 0.7);
    const tilted = m4.multiply(initialTilt, trackball);

    let oriented = tilted;
    const compassMatrix = magnetometerClient.getCompassMatrix();
    if (compassMatrix) {
        oriented = m4.multiply(compassMatrix, tilted);
    }

    return m4.multiply(m4.translation(0, 0, modelViewDistance), oriented);
}

function drawSurfacePass(eyeShift, projection, color) {
    const baseModelView = buildModelView();
    const eyeModelView = m4.multiply(eyeShift, baseModelView);
    const modelViewProjection = m4.multiply(projection, eyeModelView);

    gl.useProgram(surfaceProgram);
    gl.uniformMatrix4fv(surfaceMvpUniform, false, modelViewProjection);

    surface.bindPositions(surfaceVertexAttrib);

    const filledColor = [color[0] * filledShadeFactor, color[1] * filledShadeFactor, color[2] * filledShadeFactor];
    gl.uniform3fv(surfaceColorUniform, filledColor);
    gl.uniform1f(surfaceDepthBiasUniform, 0.0);
    surface.drawFilled();

    gl.uniform3fv(surfaceColorUniform, color);
    gl.uniform1f(surfaceDepthBiasUniform, wireframeDepthBias);
    surface.drawWireframe();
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

function animate() {
    draw();
    refreshSensorReadout();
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
    webcamQuad = new WebcamQuad(gl);
    magnetometerClient = new MagnetometerClient();

    trackballRotator = new TrackballRotator(canvas, null, 0);

    bindSlider('eyeSeparation', 'eyeSeparationValue', '', function(v) { eyeSeparation = v; });
    bindSlider('fieldOfView', 'fieldOfViewValue', '°', function(v) { fieldOfViewDegrees = v; });
    bindSlider('nearClipping', 'nearClippingValue', '', function(v) { nearClippingDistance = v; });
    bindSlider('convergence', 'convergenceValue', '', function(v) { convergenceDistance = v; });
    bindSensorControls();

    startWebcam();
    animate();
}

window.addEventListener('load', init);
