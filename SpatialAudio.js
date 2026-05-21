'use strict';

// Audio graph:   <audio> -> MediaElementSource -> Panner -> [LowPassFilter ->] Destination
// Filter is bypassed/inserted at runtime via the checkbox.

const lowPassCutoffHz = 600;
const lowPassQ = 0.7;
const pannerRefDistance = 1.0;
const pannerRolloffFactor = 1.2;

function SpatialAudio(audioElement) {
    this.audioElement = audioElement;
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.sourceNode = this.audioContext.createMediaElementSource(audioElement);

    this.panner = this.audioContext.createPanner();
    this.panner.panningModel = 'HRTF';
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = pannerRefDistance;
    this.panner.rolloffFactor = pannerRolloffFactor;

    this.filter = this.audioContext.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = lowPassCutoffHz;
    this.filter.Q.value = lowPassQ;

    this.filterEnabled = false;
    this.sourceNode.connect(this.panner);
    this.panner.connect(this.audioContext.destination);

    this.setSourcePosition = function(x, y, z) {
        if (this.panner.positionX) {
            this.panner.positionX.value = x;
            this.panner.positionY.value = y;
            this.panner.positionZ.value = z;
        } else {
            this.panner.setPosition(x, y, z);
        }
    };

    this.setFilterEnabled = function(enabled) {
        if (enabled === this.filterEnabled) {
            return;
        }
        this.panner.disconnect();
        if (enabled) {
            this.panner.connect(this.filter);
            this.filter.connect(this.audioContext.destination);
        } else {
            this.filter.disconnect();
            this.panner.connect(this.audioContext.destination);
        }
        this.filterEnabled = enabled;
    };

    this.play = function() {
        const context = this.audioContext;
        const element = this.audioElement;
        const resume = context.state === 'suspended' ? context.resume() : Promise.resolve();
        return resume.then(function() { return element.play(); });
    };

    this.pause = function() {
        this.audioElement.pause();
    };

    this.isPlaying = function() {
        return !this.audioElement.paused;
    };
}
