'use strict';

// AR.js sets the camera <video> with inline `width`, `height`, and a negative
// `margin-left` for letterboxing. Author CSS !important loses to inline styles
// that AR.js (re)applies on every onResize. Set them inline-!important from JS
// so the video stays pinned to the full viewport.
function forceVideoFullscreen() {
    const v = document.querySelector('body > video');
    if (!v) return;
    v.style.setProperty('position', 'fixed', 'important');
    v.style.setProperty('top', '0', 'important');
    v.style.setProperty('left', '0', 'important');
    v.style.setProperty('width', '100vw', 'important');
    v.style.setProperty('height', '100vh', 'important');
    v.style.setProperty('margin', '0', 'important');
    v.style.setProperty('object-fit', 'cover', 'important');
    v.style.setProperty('z-index', '0', 'important');
}

AFRAME.registerComponent('keep-transparent', {
    tick: function () {
        const r = this.el.renderer;
        if (r) r.setClearAlpha(0);
    }
});

AFRAME.registerComponent('sinusoid-surface', {
    init: function () {
        const group = buildSinusoidGroup();
        this.el.setObject3D('mesh', group);

        const marker = this.el.parentEl;
        marker.addEventListener('markerFound', () => {
            console.log('markerFound: own pattern detected, surface visible');
        });
        marker.addEventListener('markerLost', () => {
            console.log('markerLost: pattern out of frame');
        });
    },

    remove: function () {
        this.el.removeObject3D('mesh');
    }
});

window.addEventListener('error', (event) => {
    if (event.message && event.message.toLowerCase().includes('getusermedia')) {
        const banner = document.getElementById('permissionError');
        if (banner) {
            banner.textContent = 'Camera access denied or unavailable. Open this page over HTTPS or localhost and grant camera permission.';
            banner.style.display = 'block';
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    setInterval(forceVideoFullscreen, 500);
    window.addEventListener('resize', forceVideoFullscreen);
});
