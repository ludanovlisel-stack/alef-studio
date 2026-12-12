"use client"

import { useEffect, useRef, useState, type CSSProperties } from "react"

/**
 * Little Ember in 3D on the terrace of the panorama, in place of the painted fox: the same size, seen from the same
 * height, in the warm evening light of the picture. The picture keeps its painted fox until she is ready (and when 3D
 * is not a good idea: no WebGL, reduced motion, data saver, a phone); then a patch of the terrace without the painted
 * fox and the 3D one appear together. She sits and breathes (the model's own loop); nothing else moves.
 */

/** Where she sits, in pixels of the panorama (1344 × 756): her box, and the patch that hides the painted fox */
const BOX = { x: 496, y: 424, w: 84, h: 78 }
const PATCH = { x: 500, y: 430, w: 76, h: 70 }
const MODEL = "/ember/little-ember-sit.v2.glb"

/** How she is turned and seen (tuned against the painting) */
const LOOK = {
  yaw: 0.42, // she turns a little to the right, as painted
  pitch: 0.62, // the camera looks down at her from the height of the picture's eye (radians)
  height: 0.66, // her height in the box (the rest is air for the ears and the tail)
  ground: 0.885, // where her paws stand, from the top of the box
  dx: 0.02, // a hair to the right in the box
}

const place = (b: { x: number; y: number; w: number; h: number }) =>
  ({ "--x": b.x, "--y": b.y, "--w": b.w, "--h": b.h }) as CSSProperties

function wanted() {
  if (typeof window === "undefined") return false
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false
  if (!window.matchMedia("(min-width: 1100px) and (min-height: 560px) and (min-aspect-ratio: 1/1) and (pointer: fine)").matches) return false
  const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  if (conn?.saveData) return false
  try {
    const c = document.createElement("canvas")
    return !!(c.getContext("webgl2") || c.getContext("webgl"))
  } catch {
    return false
  }
}

export function PanoramaFox() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!wanted()) return
    const cv = canvas.current
    if (!cv) return
    let stop = false
    let cleanup = () => {}

    // after the first screen has painted: three.js and the model are not on the way of anything
    const start = () => {
      void (async () => {
        const THREE = await import("three")
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js")
        const { DRACOLoader } = await import("three/examples/jsm/loaders/DRACOLoader.js")
        if (stop) return

        const renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: "low-power" })
        renderer.outputColorSpace = THREE.SRGBColorSpace
        renderer.toneMapping = THREE.ACESFilmicToneMapping
        renderer.toneMappingExposure = 0.98
        renderer.setClearColor(0x000000, 0)

        const scene = new THREE.Scene()
        // the evening of the picture: warm sky light, a low golden sun from the left, cool sea light from below
        scene.add(new THREE.HemisphereLight(0xffe2bd, 0x2c5a66, 1.25))
        const sun = new THREE.DirectionalLight(0xffc98a, 2.6)
        sun.position.set(-2.2, 2.4, 2.6)
        scene.add(sun)
        const rim = new THREE.DirectionalLight(0xbfe4f0, 0.9)
        rim.position.set(2.5, 1.5, -2)
        scene.add(rim)

        const draco = new DRACOLoader().setDecoderPath("/draco/")
        const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL)
        draco.dispose()
        if (stop) { renderer.dispose(); return }

        const fox = gltf.scene
        fox.rotation.y = LOOK.yaw
        scene.add(fox)
        fox.updateMatrixWorld(true)
        const box = new THREE.Box3().setFromObject(fox)
        const size = box.getSize(new THREE.Vector3())
        const centre = box.getCenter(new THREE.Vector3())

        // an orthographic eye, tilted down like the picture's: she fills LOOK.height of the box, paws on LOOK.ground
        const aspect = BOX.w / BOX.h
        const viewH = size.y / LOOK.height
        const camera = new THREE.OrthographicCamera((-viewH * aspect) / 2, (viewH * aspect) / 2, viewH / 2, -viewH / 2, 0.01, 100)
        const dist = 10
        camera.position.set(centre.x, centre.y + Math.sin(LOOK.pitch) * dist, centre.z + Math.cos(LOOK.pitch) * dist)
        camera.lookAt(centre)
        camera.updateMatrixWorld()
        // move the view so her lowest point sits at LOOK.ground and her middle at the box's middle (+ dx)
        const corners: InstanceType<typeof THREE.Vector3>[] = []
        for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z).project(camera))
        const minY = Math.min(...corners.map((p) => p.y)), minX = Math.min(...corners.map((p) => p.x)), maxX = Math.max(...corners.map((p) => p.x))
        const wantY = 1 - LOOK.ground * 2, wantX = LOOK.dx * 2
        camera.left -= ((wantX - (minX + maxX) / 2) * (camera.right - camera.left)) / 2
        camera.right = camera.left + viewH * aspect
        const shiftY = ((wantY - minY) * (camera.top - camera.bottom)) / 2
        camera.bottom -= shiftY
        camera.top -= shiftY
        camera.updateProjectionMatrix()

        const mixer = new THREE.AnimationMixer(fox)
        const clip = gltf.animations[0]
        if (clip) mixer.clipAction(clip).play()

        const resize = () => {
          const r = cv.getBoundingClientRect()
          const dpr = Math.min(window.devicePixelRatio || 1, 2)
          renderer.setPixelRatio(dpr)
          renderer.setSize(Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height)), false)
        }
        resize()
        const ro = new ResizeObserver(resize)
        ro.observe(cv)

        // she breathes only while she can be seen
        let visible = true
        const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting })
        io.observe(cv)
        const clock = new THREE.Clock()
        let raf = 0
        const frame = () => {
          raf = requestAnimationFrame(frame)
          const dt = Math.min(clock.getDelta(), 0.1)
          if (!visible || document.hidden) return
          mixer.update(dt)
          renderer.render(scene, camera)
        }
        mixer.update(0)
        renderer.render(scene, camera)
        frame()
        setReady(true)

        cleanup = () => {
          cancelAnimationFrame(raf)
          ro.disconnect()
          io.disconnect()
          mixer.stopAllAction()
          renderer.dispose()
        }
      })().catch(() => undefined)
    }

    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
    let t = 0
    if (idle) idle(start, { timeout: 2500 })
    else t = window.setTimeout(start, 1200)
    return () => { stop = true; window.clearTimeout(t); cleanup() }
  }, [])

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the terrace without the painted fox, under the 3D one */}
      <img className="jw-fox3d-patch" data-on={ready || undefined} src="/world/panorama-fox-patch.webp" alt="" aria-hidden="true" style={place(PATCH)} draggable={false} />
      <span className="jw-fox3d-shadow" data-on={ready || undefined} aria-hidden="true" style={place(BOX)} />
      <canvas ref={canvas} className="jw-fox3d" data-on={ready || undefined} aria-hidden="true" style={place(BOX)} />
    </>
  )
}
