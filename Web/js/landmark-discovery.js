
import { LANDMARKS } from './city-config.js';

const STORAGE_KEY = 'ann-arbor-landmark-discovery';
const DISCOVERY_RADIUS = 80;
const NOTIFICATION_DURATION = 4000;

export class LandmarkDiscovery {
  constructor() {
    this.landmarks = LANDMARKS.filter(
      landmark => !landmark.art
    );

    this.discovered = this.loadProgress();
    this.notificationTimer = null;

    this.panel = document.getElementById('landmark-panel');
    this.list = document.getElementById('landmark-list');
    this.counter = document.getElementById('landmark-counter');
    this.progress = document.getElementById('landmark-progress');
    this.notification = document.getElementById('landmark-notification');
    this.toggleButton = document.getElementById('landmark-toggle');
    this.closeButton = document.getElementById('landmark-close');

    this.bindEvents();
    this.render();
  }

  bindEvents() {
    this.toggleButton?.addEventListener('click', () => {
      this.panel?.classList.toggle('open');
    });

    this.closeButton?.addEventListener('click', () => {
      this.panel?.classList.remove('open');
    });
  }

  loadProgress() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      const ids = saved ? JSON.parse(saved) : [];

      if (!Array.isArray(ids)) {
        return new Set();
      }

      const validIds = new Set(
        this.landmarks.map(landmark => landmark.id)
      );

      return new Set(ids.filter(id => validIds.has(id)));
    } catch {
      return new Set();
    }
  }

  saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify([...this.discovered])
      );
    } catch {
      console.warn('Unable to save landmark progress.');
    }
  }

  update(position) {
    if (!position) {
      return;
    }

    if (!Number.isFinite(position.x) ||
        !Number.isFinite(position.z)) {
      return;
    }

    for (const landmark of this.landmarks) {
      if (this.discovered.has(landmark.id)) {
        continue;
      }

      const distance = Math.hypot(
        position.x - landmark.x,
        position.z - landmark.z
      );

      if (distance <= DISCOVERY_RADIUS) {
        this.discover(landmark);
      }
    }
  }

  discover(landmark) {
    if (this.discovered.has(landmark.id)) {
      return;
    }

    this.discovered.add(landmark.id);

    this.saveProgress();
    this.render();
    this.showNotification(landmark);
  }

  showNotification(landmark) {
    if (!this.notification) {
      return;
    }

    clearTimeout(this.notificationTimer);

    this.notification.replaceChildren();

    const heading = document.createElement('div');
    heading.className = 'landmark-notification-heading';
    heading.textContent = 'NEW LANDMARK DISCOVERED';

    const name = document.createElement('div');
    name.className = 'landmark-notification-name';
    name.textContent = landmark.name;

    const detail = document.createElement('div');
    detail.className = 'landmark-notification-detail';
    detail.textContent = landmark.district || 'Ann Arbor';

    const count = document.createElement('div');
    count.className = 'landmark-notification-count';
    count.textContent =
      `${this.discovered.size} of ${this.landmarks.length} discovered`;

    this.notification.append(heading, name, detail, count);
    this.notification.classList.add('visible');

    this.notificationTimer = setTimeout(() => {
      this.notification.classList.remove('visible');
    }, NOTIFICATION_DURATION);
  }

  render() {
    const total = this.landmarks.length;
    const discoveredCount = this.discovered.size;

    if (this.counter) {
      this.counter.textContent = `${discoveredCount} / ${total}`;
    }

    if (this.progress) {
      const percentage = total > 0
        ? (discoveredCount / total) * 100
        : 0;

      this.progress.style.width = `${percentage}%`;
    }

    if (!this.list) {
      return;
    }

    this.list.replaceChildren();

    for (const landmark of this.landmarks) {
      const isDiscovered = this.discovered.has(landmark.id);

      const item = document.createElement('div');
      item.className = 'landmark-item';

      item.classList.add(
        isDiscovered ? 'discovered' : 'undiscovered'
      );

      const icon = document.createElement('span');
      icon.className = 'landmark-item-icon';
      icon.textContent = isDiscovered ? '✓' : '?';

      const information = document.createElement('div');
      information.className = 'landmark-item-info';

      const name = document.createElement('div');
      name.className = 'landmark-item-name';
      name.textContent = landmark.name;

      const district = document.createElement('div');
      district.className = 'landmark-item-district';
      district.textContent = landmark.district || 'Ann Arbor';

      const status = document.createElement('span');
      status.className = 'landmark-item-status';
      status.textContent = isDiscovered
        ? 'Discovered'
        : 'Undiscovered';

      information.append(name, district);
      item.append(icon, information, status);
      this.list.appendChild(item);
    }
  }

  getProgress() {
    return {
      discovered: this.discovered.size,
      total: this.landmarks.length
    };
  }
}
