'use strict';

const sphereRadius = 0.12;
const sphereLatitudeBands = 16;
const sphereLongitudeBands = 24;

function buildSphereMesh() {
    const positions = [];
    const fillIndices = [];

    for (let latIndex = 0; latIndex <= sphereLatitudeBands; latIndex++) {
        const polar = latIndex * Math.PI / sphereLatitudeBands;
        const sinPolar = Math.sin(polar);
        const cosPolar = Math.cos(polar);
        for (let lonIndex = 0; lonIndex <= sphereLongitudeBands; lonIndex++) {
            const azimuth = lonIndex * 2 * Math.PI / sphereLongitudeBands;
            const x = sphereRadius * sinPolar * Math.cos(azimuth);
            const y = sphereRadius * cosPolar;
            const z = sphereRadius * sinPolar * Math.sin(azimuth);
            positions.push(x, y, z);
        }
    }

    const stride = sphereLongitudeBands + 1;
    for (let latIndex = 0; latIndex < sphereLatitudeBands; latIndex++) {
        for (let lonIndex = 0; lonIndex < sphereLongitudeBands; lonIndex++) {
            const a = latIndex * stride + lonIndex;
            const b = a + stride;
            fillIndices.push(a, b, a + 1);
            fillIndices.push(a + 1, b, b + 1);
        }
    }

    return {
        positions: new Float32Array(positions),
        fillIndices: new Uint16Array(fillIndices)
    };
}

function Sphere(gl) {
    const mesh = buildSphereMesh();
    this.positionBuffer = gl.createBuffer();
    this.fillIndexBuffer = gl.createBuffer();
    this.fillIndexCount = mesh.fillIndices.length;

    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.fillIndexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.fillIndices, gl.STATIC_DRAW);

    this.bindPositions = function(attribLocation) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.vertexAttribPointer(attribLocation, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(attribLocation);
    };

    this.drawFilled = function() {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.fillIndexBuffer);
        gl.drawElements(gl.TRIANGLES, this.fillIndexCount, gl.UNSIGNED_SHORT, 0);
    };
}
