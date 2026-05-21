'use strict';

// Surface of Revolution of a General Sinusoid (variant 2 — re-used from PA#1).
// x(r, beta) = r * cos(beta)
// y(r, beta) = r * sin(beta)
// z(r, beta) = a * cos(n * pi * r / R)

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

function buildSurfaceBuffers() {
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

function buildSinusoidGroup() {
    const buffers = buildSurfaceBuffers();

    const filledGeometry = new THREE.BufferGeometry();
    filledGeometry.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
    filledGeometry.setIndex(new THREE.BufferAttribute(buffers.fillIndices, 1));
    filledGeometry.computeBoundingSphere();

    const filledMaterial = new THREE.MeshBasicMaterial({
        color: 0xE8A04C,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 1
    });
    const filledMesh = new THREE.Mesh(filledGeometry, filledMaterial);

    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute('position', new THREE.BufferAttribute(buffers.positions, 3));
    lineGeometry.setIndex(new THREE.BufferAttribute(buffers.lineIndices, 1));
    const lineMaterial = new THREE.LineBasicMaterial({ color: 0x3B2A1A });
    const wireframe = new THREE.LineSegments(lineGeometry, lineMaterial);

    const group = new THREE.Group();
    group.add(filledMesh);
    group.add(wireframe);

    // Marker frame is XZ in AR.js (Y is the marker normal). Source surface lives in XY with z = height —
    // rotate so wave height becomes world Y, then lift the whole group so the deepest trough sits on the marker plane.
    const visualScale = 0.5;
    group.rotation.x = -Math.PI / 2;
    group.scale.setScalar(visualScale);
    group.position.y = surfaceAmplitude * visualScale;

    return group;
}
