import * as THREE from 'three/webgpu';
import { LANDMARKS } from './city-config.js';
import { groundHeight } from './terrain.js';

const STORAGE_KEY = 'ann-arbor-race-records';
const CHECKPOINT_RADIUS = 45;

const COURSE_DEFINITIONS = [
  {
    id: 'campus',
    name: 'Campus Challenge',
    stops: ['diag', 'burton', 'hill', 'union', 'umma']
  },
  {
    id: 'sports',
    name: 'Sports Circuit',
    stops: ['stadium', 'crisler', 'yost', 'union']
  },
  {
    id: 'downtown',
    name: 'Downtown Dash',
    stops: ['library', 'towerplaza', 'kerrytown', 'market']
  }
];

export class CheckpointRacing {
  constructor(scene, controllerManager) {
    this.scene = scene;
    this.controllerManager = controllerManager;

    this.courses = COURSE_DEFINITIONS.map(course => ({
      ...course,
      checkpoints: course.stops.map(id =>
        LANDMARKS.find(landmark => landmark.id === id)
      ).filter(Boolean)
    })).filter(course => course.checkpoints.length >= 2);

    this.course = null;
    this.state = 'idle';
    this.index = 0;
    this.startedAt = 0;
    this.countdownEnd = 0;
    this.marker = null;
    this.records = this.loadRecords();

    this.panel = document.getElementById('race-panel');
    this.select = document.getElementById('race-course');
    this.timer = document.getElementById('race-timer');
    this.progress = document.getElementById('race-progress');
    this.status = document.getElementById('race-status');
    this.best = document.getElementById('race-best');
    this.target = document.getElementById('race-target');
    this.distance = document.getElementById('race-distance');
    this.hud = document.getElementById('race-hud');
    this.toggle = document.getElementById('race-toggle');

    this.select.replaceChildren();

    for (const course of this.courses) {
      const option = document.createElement('option');
      option.value = course.id;
      option.textContent = course.name;
      this.select.appendChild(option);
    }

    this.toggle.onclick = () => {
      document.getElementById('gps-panel')
        ?.classList.remove('open');

      document.getElementById('landmark-panel')
        ?.classList.remove('open');

      this.panel.classList.toggle('open');
    };

    document.getElementById('race-close').onclick = () => {
      this.panel.classList.remove('open');
    };

    document.getElementById('race-start').onclick = () => {
      this.start();
    };

    document.getElementById('race-restart').onclick = () => {
      this.start();
    };

    document.getElementById('race-cancel').onclick = () => {
      this.cancel();
    };

    this.select.onchange = () => this.showBest();

    this.showBest();
  }

  loadRecords() {
    try {
      const data = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || '{}'
      );

      return data && typeof data === 'object'
        ? data : {};
    } catch {
      return {};
    }
  }

  saveRecords() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(this.records)
      );
    } catch {
      console.warn('Unable to save race records.');
    }
  }

  formatTime(milliseconds) {
    const seconds = Math.max(0, milliseconds) / 1000;
    const minutes = Math.floor(seconds / 60);
    const remaining = (seconds % 60)
      .toFixed(2).padStart(5, '0');

    return minutes + ':' + remaining;
  }

  showBest() {
    const record = this.records[this.select.value];

    this.best.textContent = Number.isFinite(record)
      ? this.formatTime(record)
      : '--';
  }

  start() {
    const course = this.courses.find(
      item => item.id === this.select.value
    );

    if (!course) {
      this.status.textContent = 'No course available.';
      return;
    }

    this.clearMarker();

    this.course = course;
    this.index = 0;
    this.state = 'countdown';
    this.countdownEnd = performance.now() + 3000;

    this.timer.textContent = '0:00.00';
    this.progress.textContent =
      '0 / ' + course.checkpoints.length;

    this.status.textContent = 'Get ready!';
    this.hud.textContent = '3';
    this.hud.classList.add('visible');
    this.toggle.classList.add('race-active');
    this.select.disabled = true;

    this.showCheckpoint();
    this.showBest();
  }

  showCheckpoint() {
    this.clearMarker();

    const checkpoint = this.course?.checkpoints[this.index];

    if (!checkpoint) return;

    const group = new THREE.Group();

    const material = new THREE.MeshBasicMaterial({
      color: 0xffcb05,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false
    });

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(7, 9, 48),
      material
    );

    ring.position.y = 12;
    group.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(2, 2, 35, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffcb05,
        transparent: true,
        opacity: 0.3,
        depthWrite: false
      })
    );

    beam.position.y = 17.5;
    group.add(beam);

    const height = groundHeight(
      checkpoint.x,
      checkpoint.z
    );

    group.position.set(
      checkpoint.x,
      Number.isFinite(height) ? height : 0,
      checkpoint.z
    );

    this.scene.add(group);
    this.marker = group;

    this.target.textContent = checkpoint.name;
  }

  clearMarker() {
    if (!this.marker) return;

    this.scene.remove(this.marker);

    this.marker.traverse(object => {
      object.geometry?.dispose();
      object.material?.dispose();
    });

    this.marker = null;
  }

  update() {
    if (this.state === 'idle' ||
        this.state === 'finished') return;

    const now = performance.now();

    if (this.state === 'countdown') {
      const remaining = Math.ceil(
        (this.countdownEnd - now) / 1000
      );

      if (remaining > 0) {
        this.hud.textContent = remaining;
        this.status.textContent =
          'Starting in ' + remaining + '...';
        return;
      }

      this.state = 'running';
      this.startedAt = now;
      this.status.textContent = 'Race started!';
    }

    const position =
      this.controllerManager.getActiveEntity()?.position;

    if (!position) return;

    const checkpoint =
      this.course.checkpoints[this.index];

    if (!checkpoint) return;

    const elapsed = now - this.startedAt;

    const distance = Math.hypot(
      position.x - checkpoint.x,
      position.z - checkpoint.z
    );

    this.timer.textContent = this.formatTime(elapsed);
    this.distance.textContent =
      Math.round(distance) + ' m';

    this.hud.textContent =
      this.formatTime(elapsed) +
      ' | ' + this.index +
      '/' + this.course.checkpoints.length +
      ' | ' + checkpoint.name +
      ' (' + Math.round(distance) + ' m)';

    if (this.marker) {
      this.marker.rotation.y += 0.02;
    }

    if (distance <= CHECKPOINT_RADIUS) {
      this.index++;

      this.progress.textContent =
        this.index + ' / ' +
        this.course.checkpoints.length;

      if (this.index >= this.course.checkpoints.length) {
        this.finish(elapsed);
      } else {
        this.status.textContent =
          'Checkpoint ' + this.index + ' reached!';

        this.showCheckpoint();
      }
    }
  }

  finish(elapsed) {
    this.state = 'finished';
    this.clearMarker();

    const previous = this.records[this.course.id];

    const isRecord =
      !Number.isFinite(previous) ||
      elapsed < previous;

    if (isRecord) {
      this.records[this.course.id] = elapsed;
      this.saveRecords();
    }

    this.timer.textContent = this.formatTime(elapsed);
    this.target.textContent = 'Finish';
    this.distance.textContent = '0 m';

    this.status.textContent = isRecord
      ? 'Race complete! New personal best!'
      : 'Race complete!';

    this.hud.textContent =
      'FINISHED — ' + this.formatTime(elapsed) +
      (isRecord ? ' — NEW RECORD!' : '');

    this.toggle.classList.remove('race-active');
    this.select.disabled = false;
    this.panel.classList.add('open');

    this.showBest();
  }

  cancel() {
    this.state = 'idle';
    this.clearMarker();

    this.course = null;
    this.index = 0;

    this.timer.textContent = '0:00.00';
    this.progress.textContent = '0 / 0';
    this.target.textContent = '--';
    this.distance.textContent = '--';
    this.status.textContent = 'Race cancelled.';

    this.hud.classList.remove('visible');
    this.toggle.classList.remove('race-active');
    this.select.disabled = false;
  }
}
