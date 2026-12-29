import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {matches, positionModel} from './placement.js';

const $ = id => document.getElementById(id);
const instructions = {
  floor: 'Apunta al piso y mueve el celular lentamente.',
  wall: 'Apunta de frente a la pared y muévete de lado.',
  ceiling: 'Apunta al techo. Si no se detecta, usa Piso y sube la altura Y.'
};

function disposeScene(scene) {
  const textures = new Set();
  scene.traverse(node => {
    node.geometry?.dispose();
    node.skeleton?.dispose();
    for (const material of [].concat(node.material || [])) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      material.dispose();
    }
  });
  for (const texture of textures) {
    texture.image?.close?.();
    texture.dispose();
  }
}

export async function startAR(url, mv, initialMode, onMode) {
  const root = $('xr'), place = $('place'), hint = $('hint');
  const session = await navigator.xr.requestSession('immersive-ar', {
    requiredFeatures: ['hit-test', 'dom-overlay'], domOverlay: {root}
  });
  let ended = false;
  const done = new Promise(resolve => session.addEventListener('end', () => {
    ended = true;
    resolve();
  }, {once:true}));
  const events = new AbortController();
  const on = (target, name, handler) => target.addEventListener(name, handler, {signal: events.signal});
  const scene = new THREE.Scene(), group = new THREE.Group();
  const draco = new DRACOLoader().setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
  const motion = $('motion'), clip = $('clip'), play = $('play');
  const resume = !mv.paused;
  let renderer, source;
  try {
    mv.pause();
    root.classList.add('active');
    on($('exitAR'), 'click', () => session.end());
    on(root, 'beforexrselect', event => event.preventDefault());
    hint.textContent = 'Cargando modelo…';
    place.disabled = true;
    place.textContent = 'Colocar';
    const height = $('heightY'), size = $('sizeAR');
    let mode = initialMode, locked = false, matrix = null, eye, bounds;
    const modes = root.querySelectorAll('[data-mode]');
    function search(next) {
      mode = next;
      onMode(mode);
      locked = false;
      matrix = null;
      group.visible = false;
      place.disabled = true;
      place.textContent = 'Colocar';
      for (const button of modes) button.setAttribute('aria-pressed', button.dataset.mode === mode);
    }
    for (const button of modes) on(button, 'click', () => search(button.dataset.mode));
    search(mode);
    function adjust() {
      $('cm').value = height.value + ' cm';
      $('percent').value = Math.round(100 * 2 ** size.value) + '%';
      if (matrix) positionModel(group, bounds, mode, matrix, eye, height.value / 100, 2 ** size.value);
    }
    function reset() {
      height.value = size.value = 0;
      adjust();
    }
    reset();
    on(height, 'input', adjust);
    on(size, 'input', adjust);
    on($('resetAR'), 'click', reset);
    on(place, 'click', () => {
      if (locked) return search(mode);
      if (!matrix) return;
      locked = true;
      place.textContent = 'Reubicar';
      hint.textContent = 'Modelo colocado';
    });

    renderer = new THREE.WebGLRenderer({alpha:true, antialias:true});
    renderer.xr.enabled = true;
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    if (ended) return;
    const viewer = await session.requestReferenceSpace('viewer');
    source = await session.requestHitTestSource({space:viewer, entityTypes:['plane']});
    const loader = new GLTFLoader().setDRACOLoader(draco).setMeshoptDecoder(MeshoptDecoder);
    const model = await loader.loadAsync(url);
    scene.add(group);
    group.add(model.scene);
    if (ended) return;
    bounds = new THREE.Box3().setFromObject(model.scene);
    if (bounds.isEmpty()) throw Error('Modelo sin geometría');
    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(3,5,4);
    scene.add(light, new THREE.HemisphereLight(0xffffff, 0xdde0ef, 2));

    const mixer = new THREE.AnimationMixer(model.scene);
    if (model.animations.length && !motion.classList.contains('hidden')) {
      $('adjust').prepend(motion);
      // Los controles del visor permanecen intactos al salir de la sesión.
      const select = clip.cloneNode(true), toggle = play.cloneNode(true);
      select.selectedIndex = clip.selectedIndex;
      motion.replaceChildren(select, toggle);
      let playing = resume;
      function change() {
        mixer.stopAllAction();
        mixer.clipAction(model.animations[select.selectedIndex] || model.animations[0]).play();
      }
      function playback() {
        mixer.timeScale = playing ? 1 : 0;
        toggle.textContent = playing ? 'Pausar' : 'Reproducir';
      }
      on(select, 'change', () => { change(); playing = true; playback(); });
      on(toggle, 'click', () => { playing = !playing; playback(); });
      change();
      mixer.setTime(mv.currentTime);
      playback();
    }
    const camera = new THREE.PerspectiveCamera();
    const clock = new THREE.Clock();
    renderer.setAnimationLoop((_, frame) => {
      if (!frame || ended) return;
      if (!locked) {
        const space = renderer.xr.getReferenceSpace();
        const pose = frame.getViewerPose(space);
        matrix = null;
        if (pose && !pose.emulatedPosition) {
          eye = pose.transform.position;
          for (const result of frame.getHitTestResults(source)) {
            const hit = result.getPose(space);
            if (hit && matches(mode, hit.transform.matrix, eye.y)) {
              matrix = hit.transform.matrix;
              break;
            }
          }
        }
        group.visible = !!matrix;
        place.disabled = !matrix;
        const message = matrix ? 'Pulsa Colocar para fijar el modelo.' : instructions[mode];
        if (hint.textContent !== message) hint.textContent = message;
        if (matrix) positionModel(group, bounds, mode, matrix, eye, height.value / 100, 2 ** size.value);
      }
      mixer.update(Math.min(clock.getDelta(), 0.1));
      renderer.render(scene, camera);
    });
    await done;
  } catch (err) {
    if (!ended) throw err;
  } finally {
    events.abort();
    renderer?.setAnimationLoop(null);
    if (!ended) {
      source?.cancel();
      await session.end().catch(() => {});
    }
    root.classList.remove('active');
    motion.replaceChildren(clip, play);
    $('tools').append(motion);
    disposeScene(scene);
    draco.dispose();
    renderer?.dispose();
    if (resume && mv.isConnected) mv.play();
  }
}
