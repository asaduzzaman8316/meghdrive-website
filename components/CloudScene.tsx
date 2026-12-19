"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import FlaticonIcon from "./FlaticonIcon";

export default function CloudScene() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">("loading");

  useEffect(() => {
    const container = containerRef.current;
    const canvas = container?.querySelector("canvas");
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    } catch {
      setStatus("fallback");
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
    camera.position.set(0, 0, 5.4);

    const rendererPixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(rendererPixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const cloudGroup = new THREE.Group();
    scene.add(cloudGroup);

    const silhouette = new THREE.Shape();
    silhouette.moveTo(-1.35, -0.5);
    silhouette.lineTo(-1.35, -0.2);
    silhouette.bezierCurveTo(-1.35, 0.16, -1.05, 0.47, -0.68, 0.47);
    silhouette.bezierCurveTo(-0.49, 0.47, -0.32, 0.39, -0.19, 0.26);
    silhouette.bezierCurveTo(-0.04, 0.68, 0.35, 0.87, 0.72, 0.72);
    silhouette.bezierCurveTo(1.03, 0.61, 1.21, 0.31, 1.18, -0.01);
    silhouette.bezierCurveTo(1.51, -0.04, 1.7, -0.32, 1.58, -0.61);
    silhouette.lineTo(-1.07, -0.61);
    silhouette.bezierCurveTo(-1.24, -0.61, -1.35, -0.57, -1.35, -0.5);

    const cloudGeometry = new THREE.ExtrudeGeometry(silhouette, {
      depth: 0.42,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.1,
      curveSegments: 18,
    });
    cloudGeometry.translate(0, 0, -0.21);
    const cloudMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x58b8a5,
      roughness: 0.3,
      metalness: 0.08,
      clearcoat: 0.75,
      clearcoatRoughness: 0.25,
    });
    const cloudMesh = new THREE.Mesh(cloudGeometry, cloudMaterial);
    cloudGroup.add(cloudMesh);

    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0x8bcfc0, transparent: true, opacity: 0.72 });
    const orbit = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.012, 8, 120), ringMaterial);
    orbit.rotation.set(0.85, 0.1, -0.25);
    scene.add(orbit);

    const backOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(1.64, 0.009, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xc3e6dc, transparent: true, opacity: 0.82 }),
    );
    backOrbit.rotation.set(1.18, 0.35, 0.2);
    scene.add(backOrbit);

    scene.add(new THREE.AmbientLight(0xffffff, 1.7));
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
    keyLight.position.set(-2.2, 3, 5);
    scene.add(keyLight);

    const particles: { mesh: THREE.Mesh; y: number }[] = [];
    const particleMaterial = new THREE.MeshBasicMaterial({ color: 0xe7b454 });
    const particleGeometry = new THREE.SphereGeometry(0.045, 12, 12);
    const particlePositions = [
      [-1.62, 0.62, 0.15],
      [1.58, 0.72, -0.1],
      [1.95, -0.28, 0.1],
      [-1.9, -0.38, 0],
      [0.2, 1.55, -0.1],
    ];
    for (const [x, y, z] of particlePositions) {
      const particle = new THREE.Mesh(particleGeometry, particleMaterial);
      particle.position.set(x, y, z);
      scene.add(particle);
      particles.push({ mesh: particle, y });
    }

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resizeObserver = new ResizeObserver(() => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      if (reducedMotion) renderer.render(scene, camera);
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let hasRendered = false;
    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (event: PointerEvent) => {
      const bounds = container.getBoundingClientRect();
      pointerX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 0.16;
      pointerY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 0.12;
    };
    const onPointerLeave = () => {
      pointerX = 0;
      pointerY = 0;
    };
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    const startedAt = performance.now();
    const renderFrame = (now: number) => {
      const elapsed = (now - startedAt) / 1000;
      cloudGroup.rotation.y += ((pointerX + Math.sin(elapsed * 0.45) * 0.12) - cloudGroup.rotation.y) * 0.035;
      cloudGroup.rotation.x += (pointerY - cloudGroup.rotation.x) * 0.035;
      cloudGroup.position.y = Math.sin(elapsed * 0.85) * 0.08;
      orbit.rotation.z = Math.sin(elapsed * 0.18) * 0.12;
      backOrbit.rotation.y = Math.cos(elapsed * 0.16) * 0.14;
      particles.forEach(({ mesh, y }, index) => {
        mesh.position.y = y + Math.sin(elapsed * 1.5 + index) * 0.035;
      });
      renderer.render(scene, camera);
      if (!hasRendered) {
        hasRendered = true;
        setStatus("ready");
      }
      if (!reducedMotion) frameId = window.requestAnimationFrame(renderFrame);
    };
    frameId = window.requestAnimationFrame(renderFrame);

    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`cloud-scene ${status === "loading" ? "scene-loading" : ""} ${status === "fallback" ? "scene-fallback" : ""}`}
      role="img"
      aria-label={status === "fallback" ? "Decorative cloud illustration" : "Animated three-dimensional cloud"}
    >
      <canvas />
      {status !== "ready" && (
        <span className="cloud-scene-status" aria-hidden="true">
          <FlaticonIcon name="cloud" className={status === "loading" ? "cloud-loader-icon" : ""} />
        </span>
      )}
    </div>
  );
}
