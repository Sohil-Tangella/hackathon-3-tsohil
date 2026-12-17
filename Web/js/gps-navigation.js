import { LANDMARKS } from './city-config.js';

export class GPSNavigation {
  constructor(mapSystem, controllerManager) {
    this.mapSystem = mapSystem;
    this.controllerManager = controllerManager;
    this.destination = null;
    this.lastUpdate = -Infinity;

    this.landmarks = LANDMARKS.filter(
      landmark => !landmark.art
    );

    this.panel = document.getElementById('gps-panel');
    this.select = document.getElementById('gps-destination');
    this.status = document.getElementById('gps-status');
    this.distance = document.getElementById('gps-distance');
    this.toggle = document.getElementById('gps-toggle');

    this.select.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select a destination';
    this.select.appendChild(placeholder);

    for (const landmark of this.landmarks) {
      const option = document.createElement('option');
      option.value = landmark.id;
      option.textContent = landmark.name;
      this.select.appendChild(option);
    }

    this.toggle.onclick = () => {
      document.getElementById('landmark-panel')
        ?.classList.remove('open');

      this.panel.classList.toggle('open');
    };

    document.getElementById('gps-close').onclick = () => {
      this.panel.classList.remove('open');
    };

    document.getElementById('gps-start').onclick = () => {
      this.startNavigation();
    };

    document.getElementById('gps-cancel').onclick = () => {
      this.cancelNavigation();
    };
  }

  startNavigation() {
    const landmark = this.landmarks.find(
      item => item.id === this.select.value
    );

    if (!landmark) {
      this.status.textContent = 'Please select a destination.';
      return;
    }

    this.mapSystem.setGPSDestination(landmark);
    this.destination = this.mapSystem.waypoint;
    this.status.textContent = 'Navigating to ' + landmark.name;
    this.lastUpdate = -Infinity;

    this.toggle.classList.add('gps-active');
    this.update();
  }

  cancelNavigation(message = 'Navigation cancelled.') {
    if (this.mapSystem.waypoint === this.destination) {
      this.mapSystem.waypoint = null;
    }

    this.destination = null;
    this.distance.textContent = '--';
    this.status.textContent = message;
    this.toggle.classList.remove('gps-active');
  }

  update() {
    if (!this.destination) return;

    const position =
      this.controllerManager.getActiveEntity()?.position;

    if (!position) return;

    const directDistance = Math.hypot(
      position.x - this.destination.x,
      position.z - this.destination.z
    );

    if (this.mapSystem.waypoint !== this.destination) {
      this.cancelNavigation(
        directDistance < 25 && !this.mapSystem.waypoint
          ? 'You have arrived!'
          : 'Navigation ended.'
      );
      return;
    }

    if (directDistance < 25) {
      this.cancelNavigation('You have arrived!');
      return;
    }

    const now = performance.now();

    if (now - this.lastUpdate < 250) return;

    this.lastUpdate = now;

    const points = this.mapSystem.routeFor(
      this.mapSystem,
      position.x,
      position.z
    );

    let remaining = 0;

    for (let i = 1; i < points.length; i++) {
      remaining += Math.hypot(
        points[i].x - points[i - 1].x,
        points[i].z - points[i - 1].z
      );
    }

    if (remaining >= 1000) {
      this.distance.textContent =
        (remaining / 1000).toFixed(2) + ' km';
    } else {
      this.distance.textContent =
        Math.round(remaining) + ' m';
    }
  }
}
