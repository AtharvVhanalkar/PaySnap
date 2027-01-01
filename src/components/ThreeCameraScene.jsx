import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function ThreeCameraScene() {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Setup scene
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, container.clientWidth / container.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });

    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // Placeholder camera (three basic shapes: body, lens, screen)
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1.5, 0.5), new THREE.MeshStandardMaterial({ color: 0x333333 }));
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 32), new THREE.MeshStandardMaterial({ color: 0x000000 }));
    lens.rotation.x = Math.PI / 2;
    lens.position.z = 0.5;
    group.add(body, lens);
    scene.add(group);

    const light = new THREE.DirectionalLight(0xffffff, 1);
    light.position.set(5, 5, 5);
    scene.add(light, new THREE.AmbientLight(0xffffff, 0.5));

    camera.position.z = 4;

    // Animations
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: container,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1,
        pin: true,
      }
    });

    tl.to(group.rotation, { y: Math.PI * 2, duration: 2 })
      .to(group.position, { x: -1.5, duration: 1 }, 0)
      .to(group.position, { x: 1.5, duration: 1 }, 1);

    function animate() {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      container.removeChild(renderer.domElement);
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, []);

  return <div ref={containerRef} className="fixed inset-0 z-0" />;
}
