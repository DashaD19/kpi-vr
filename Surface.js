'use strict';

// Surface of Revolution of a General Sinusoid
// x(r, β) = r · cos(β)
// y(r, β) = r · sin(β)
// z(r, β) = a · cos(n · π · r / R)

const surfaceAmplitude = 0.3;
const numberOfHalfWaves = 3;
const maximumRadius = 1.5;
const numberOfRadialSegments = 24;
const numberOfAngularSegments = 48;

function computeSurfacePoint(radialDistance, angularPosition) {
    return [
        radialDistance * Math.cos(angularPosition),
        radialDistance * Math.sin(angularPosition),
        surfaceAmplitude * Math.cos(numberOfHalfWaves * Math.PI * radialDistance / maximumRadius)
    ];
}

function buildSurfaceMesh() {
    const positions = [];
    const fillIndices = [];
    const lineIndices = [];

    const minimumRadius = 0.001;
    const radialStep = (maximumRadius - minimumRadius) / numberOfRadialSegments;

    for (let radialIndex = 0; radialIndex <= numberOfRadialSegments; radialIndex++) {
        const currentRadius = minimumRadius + radialIndex * radialStep;
        for (let angularIndex = 0; angularIndex < numberOfAngularSegments; angularIndex++) {
            const currentAngle = (angularIndex / numberOfAngularSegments) * 2 * Math.PI;
            const point = computeSurfacePoint(currentRadius, currentAngle);
            positions.push(point[0], point[1], point[2]);
        }
    }

    for (let radialIndex = 0; radialIndex < numberOfRadialSegments; radialIndex++) {
        for (let angularIndex = 0; angularIndex < numberOfAngularSegments; angularIndex++) {
            const bottomLeft  =  radialIndex      * numberOfAngularSegments +  angularIndex;
            const bottomRight =  radialIndex      * numberOfAngularSegments + ((angularIndex + 1) % numberOfAngularSegments);
            const topLeft     = (radialIndex + 1) * numberOfAngularSegments +  angularIndex;
            const topRight    = (radialIndex + 1) * numberOfAngularSegments + ((angularIndex + 1) % numberOfAngularSegments);

            fillIndices.push(bottomLeft, topLeft, bottomRight);
            fillIndices.push(bottomRight, topLeft, topRight);

            lineIndices.push(bottomLeft, bottomRight);
            lineIndices.push(bottomLeft, topLeft);
        }
    }

    // Outer-ring angular edges (not covered by the quad loop above)
    const outerRingBase = numberOfRadialSegments * numberOfAngularSegments;
    for (let angularIndex = 0; angularIndex < numberOfAngularSegments; angularIndex++) {
        lineIndices.push(
            outerRingBase + angularIndex,
            outerRingBase + ((angularIndex + 1) % numberOfAngularSegments)
        );
    }

    return {
        positions: new Float32Array(positions),
        fillIndices: new Uint16Array(fillIndices),
        lineIndices: new Uint16Array(lineIndices)
    };
}

function Surface(gl) {
    this.positionBuffer = gl.createBuffer();
    this.fillIndexBuffer = gl.createBuffer();
    this.lineIndexBuffer = gl.createBuffer();
    this.fillIndexCount = 0;
    this.lineIndexCount = 0;

    const mesh = buildSurfaceMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.fillIndexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.fillIndices, gl.STATIC_DRAW);
    this.fillIndexCount = mesh.fillIndices.length;

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.lineIndexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.lineIndices, gl.STATIC_DRAW);
    this.lineIndexCount = mesh.lineIndices.length;

    this.bindPositions = function(attribLocation) {
        gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
        gl.vertexAttribPointer(attribLocation, 3, gl.FLOAT, false, 0, 0);
        gl.enableVertexAttribArray(attribLocation);
    };

    this.drawFilled = function() {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.fillIndexBuffer);
        gl.drawElements(gl.TRIANGLES, this.fillIndexCount, gl.UNSIGNED_SHORT, 0);
    };

    this.drawWireframe = function() {
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.lineIndexBuffer);
        gl.drawElements(gl.LINES, this.lineIndexCount, gl.UNSIGNED_SHORT, 0);
    };
}
