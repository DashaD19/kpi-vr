'use strict';

// Migrated from the OpenGL reference in pa1.html.
// Returns matrices instead of calling fixed-function glFrustum/glTranslate.

function StereoCamera(convergenceDistance, eyeSeparation, aspectRatio, fieldOfViewRadians, nearClippingDistance, farClippingDistance) {
    this.convergenceDistance = convergenceDistance;
    this.eyeSeparation = eyeSeparation;
    this.aspectRatio = aspectRatio;
    this.fieldOfViewRadians = fieldOfViewRadians;
    this.nearClippingDistance = nearClippingDistance;
    this.farClippingDistance = farClippingDistance;

    const top = nearClippingDistance * Math.tan(fieldOfViewRadians / 2);
    const bottom = -top;
    const a = aspectRatio * Math.tan(fieldOfViewRadians / 2) * convergenceDistance;
    const b = a - eyeSeparation / 2;
    const c = a + eyeSeparation / 2;

    this.applyLeftFrustum = function() {
        const left  = -b * nearClippingDistance / convergenceDistance;
        const right =  c * nearClippingDistance / convergenceDistance;
        return {
            projection: m4.frustum(left, right, bottom, top, nearClippingDistance, farClippingDistance),
            eyeShift: m4.translation(eyeSeparation / 2, 0, 0)
        };
    };

    this.applyRightFrustum = function() {
        const left  = -c * nearClippingDistance / convergenceDistance;
        const right =  b * nearClippingDistance / convergenceDistance;
        return {
            projection: m4.frustum(left, right, bottom, top, nearClippingDistance, farClippingDistance),
            eyeShift: m4.translation(-eyeSeparation / 2, 0, 0)
        };
    };
}
