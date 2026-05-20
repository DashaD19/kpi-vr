'use strict';

const sensorServerSensorPath = '/sensor/connect?type=android.sensor.magnetic_field';
const headingSmoothingFactor = 0.15;

function MagnetometerClient() {
    this.socket = null;
    this.latestVector = null;
    this.smoothedHeadingRadians = null;
    this.connectionError = '';
    this.isConnected = false;

    this.connect = function(phoneIp, phonePort) {
        this.disconnect();
        this.connectionError = '';

        const sensorServerUrl = 'ws://' + phoneIp + ':' + phonePort + sensorServerSensorPath;
        let newSocket;
        try {
            newSocket = new WebSocket(sensorServerUrl);
        } catch (urlError) {
            this.connectionError = 'Invalid sensor URL (' + urlError.message + ').';
            return;
        }
        const client = this;

        newSocket.addEventListener('open', function() {
            client.isConnected = true;
        });

        newSocket.addEventListener('message', function(event) {
            try {
                const payload = JSON.parse(event.data);
                if (payload && Array.isArray(payload.values) && payload.values.length >= 3) {
                    client.latestVector = [payload.values[0], payload.values[1], payload.values[2]];
                    client.updateHeading();
                }
            } catch (parseError) {
                client.connectionError = 'Malformed sensor payload: ' + parseError.message;
            }
        });

        newSocket.addEventListener('error', function() {
            client.connectionError = 'Cannot reach ' + sensorServerUrl + ' (check IP, port, network).';
            client.isConnected = false;
        });

        newSocket.addEventListener('close', function() {
            client.isConnected = false;
        });

        this.socket = newSocket;
    };

    this.disconnect = function() {
        if (this.socket) {
            this.socket.close();
            this.socket = null;
        }
        this.isConnected = false;
        this.latestVector = null;
        this.smoothedHeadingRadians = null;
    };

    // Phone held flat, screen up: atan2(-mx, my) = 0 points to magnetic north.
    this.updateHeading = function() {
        const horizontalX = this.latestVector[0];
        const horizontalY = this.latestVector[1];
        const rawHeadingRadians = Math.atan2(-horizontalX, horizontalY);

        if (this.smoothedHeadingRadians === null) {
            this.smoothedHeadingRadians = rawHeadingRadians;
            return;
        }

        let delta = rawHeadingRadians - this.smoothedHeadingRadians;
        while (delta >  Math.PI) delta -= 2 * Math.PI;
        while (delta < -Math.PI) delta += 2 * Math.PI;
        this.smoothedHeadingRadians += headingSmoothingFactor * delta;
        while (this.smoothedHeadingRadians >  Math.PI) this.smoothedHeadingRadians -= 2 * Math.PI;
        while (this.smoothedHeadingRadians < -Math.PI) this.smoothedHeadingRadians += 2 * Math.PI;
    };

    this.getCompassMatrix = function() {
        if (this.smoothedHeadingRadians === null) {
            return null;
        }
        return m4.yRotation(this.smoothedHeadingRadians);
    };

    this.getHeadingDegrees = function() {
        if (this.smoothedHeadingRadians === null) {
            return null;
        }
        let degrees = this.smoothedHeadingRadians * 180 / Math.PI;
        if (degrees < 0) degrees += 360;
        return degrees;
    };
}
