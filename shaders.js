'use strict';

const surfaceVertexShader = `
attribute vec3 aVertexPosition;
uniform mat4 uModelViewProjection;
uniform float uDepthBias;
void main() {
    gl_Position = uModelViewProjection * vec4(aVertexPosition, 1.0);
    gl_Position.z += uDepthBias * gl_Position.w;
}
`;

const surfaceFragmentShader = `
precision mediump float;
uniform vec3 uColor;
void main() {
    gl_FragColor = vec4(uColor, 1.0);
}
`;

const quadVertexShader = `
attribute vec2 aVertexPosition;
attribute vec2 aTexCoord;
varying vec2 vTexCoord;
void main() {
    vTexCoord = aTexCoord;
    gl_Position = vec4(aVertexPosition, 0.0, 1.0);
}
`;

const quadFragmentShader = `
precision mediump float;
varying vec2 vTexCoord;
uniform sampler2D uVideoTexture;
void main() {
    gl_FragColor = texture2D(uVideoTexture, vTexCoord);
}
`;

function compileShader(gl, source, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
}

function buildProgram(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl, vertexSource, gl.VERTEX_SHADER));
    gl.attachShader(program, compileShader(gl, fragmentSource, gl.FRAGMENT_SHADER));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
    }
    return program;
}
