'use client';

import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { CADEntity, MachineSettings } from './CADTypes';
import { entityToPolylinePoints } from '@/lib/cad-utils';
import { Button } from '@/components/ui/button';
import { RotateCcw, Maximize } from 'lucide-react';

interface Preview3DProps {
  leftEntities: CADEntity[];
  rightEntities: CADEntity[];
  machineSettings: MachineSettings;
}

export default function Preview3D({ leftEntities, rightEntities, machineSettings }: Preview3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const meshGroupRef = useRef<THREE.Group | null>(null);
  const frameRef = useRef<number>(0);
  const isLoadedRef = useRef(false);

  // Create geometry data from entities
  const geometryData = useMemo(() => {
    const leftPoints: THREE.Vector3[] = [];
    for (const entity of leftEntities) {
      const pts = entityToPolylinePoints(entity);
      for (const p of pts) {
        leftPoints.push(new THREE.Vector3(p.x, p.y, 0));
      }
    }

    const rightPoints: THREE.Vector3[] = [];
    for (const entity of rightEntities) {
      const pts = entityToPolylinePoints(entity);
      for (const p of pts) {
        rightPoints.push(new THREE.Vector3(p.x, p.y, machineSettings.workDepth));
      }
    }

    return { leftPoints, rightPoints };
  }, [leftEntities, rightEntities, machineSettings.workDepth]);

  // Initialize Three.js
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a1a);
    scene.fog = new THREE.Fog(0x1a1a1a, 2000, 5000);
    sceneRef.current = scene;

    // Camera
    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 1, 10000);
    camera.position.set(400, 400, 800);
    camera.lookAt(0, 200, 500);
    cameraRef.current = camera;

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambientLight = new THREE.AmbientLight(0x404040, 2);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 3);
    dirLight.position.set(500, 800, 1000);
    dirLight.castShadow = true;
    scene.add(dirLight);

    const backLight = new THREE.DirectionalLight(0x4488ff, 1);
    backLight.position.set(-500, 200, -500);
    scene.add(backLight);

    // Grid helper
    const gridHelper = new THREE.GridHelper(2000, 20, 0x333333, 0x222222);
    gridHelper.position.set(0, 0, 0);
    scene.add(gridHelper);

    // Axes helper
    const axesHelper = new THREE.AxesHelper(200);
    axesHelper.position.set(0, 0, 0);
    scene.add(axesHelper);

    // Machine boundary box
    const w = machineSettings.workWidth;
    const h = machineSettings.workHeight;
    const d = machineSettings.workDepth;
    const boxGeom = new THREE.BoxGeometry(w, h, d);
    const boxMat = new THREE.MeshBasicMaterial({
      color: 0x333333,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });
    const boxMesh = new THREE.Mesh(boxGeom, boxMat);
    boxMesh.position.set(w / 2, h / 2, d / 2);
    scene.add(boxMesh);

    // Mesh group
    const meshGroup = new THREE.Group();
    scene.add(meshGroup);
    meshGroupRef.current = meshGroup;

    // Orbit-like controls with mouse drag
    let isDragging = false;
    let previousMouse = { x: 0, y: 0 };
    let spherical = new THREE.Spherical().setFromVector3(camera.position.clone());

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      previousMouse = { x: e.clientX, y: e.clientY };
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - previousMouse.x;
      const dy = e.clientY - previousMouse.y;
      previousMouse = { x: e.clientX, y: e.clientY };

      spherical.theta -= dx * 0.01;
      spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - dy * 0.01));

      const pos = new THREE.Vector3().setFromSpherical(spherical);
      camera.position.copy(pos);
      camera.lookAt(w / 2, h / 2, d / 2);
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      spherical.radius = Math.max(100, Math.min(3000, spherical.radius + e.deltaY * 0.5));
      const pos = new THREE.Vector3().setFromSpherical(spherical);
      camera.position.copy(pos);
      camera.lookAt(w / 2, h / 2, d / 2);
    };

    const domElement = renderer.domElement;
    domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    domElement.addEventListener('wheel', onWheel, { passive: false });

    // Resize handler
    const onResize = () => {
      if (!container) return;
      const width = container.clientWidth;
      const height = container.clientHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    // Animation loop
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();
    isLoadedRef.current = true;

    return () => {
      cancelAnimationFrame(frameRef.current);
      domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      domElement.removeEventListener('wheel', onWheel);
      resizeObserver.disconnect();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [machineSettings.workWidth, machineSettings.workHeight, machineSettings.workDepth]);

  // Update foam mesh when geometry changes
  useEffect(() => {
    const group = meshGroupRef.current;
    if (!group || !isLoadedRef.current) return;

    // Clear existing meshes
    while (group.children.length > 0) {
      const child = group.children[0];
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        if (child.material instanceof THREE.Material) {
          child.material.dispose();
        }
      }
      group.remove(child);
    }

    const { leftPoints, rightPoints } = geometryData;

    if (leftPoints.length < 2 || rightPoints.length < 2) {
      // Show placeholder
      const placeholderGeom = new THREE.BoxGeometry(100, 100, machineSettings.workDepth * 0.5);
      const placeholderMat = new THREE.MeshPhongMaterial({
        color: 0x888888,
        transparent: true,
        opacity: 0.3,
      });
      const placeholder = new THREE.Mesh(placeholderGeom, placeholderMat);
      placeholder.position.set(
        machineSettings.workWidth / 2,
        machineSettings.workHeight / 2,
        machineSettings.workDepth / 2,
      );
      group.add(placeholder);
      return;
    }

    // Create foam piece by connecting left and right profiles
    const maxPoints = Math.max(leftPoints.length, rightPoints.length);
    const minPoints = Math.min(leftPoints.length, rightPoints.length);

    const geometry = new THREE.BufferGeometry();
    const vertices: number[] = [];
    const colors: number[] = [];

    for (let i = 0; i < minPoints - 1; i++) {
      // Two triangles for each quad segment
      const lp1 = leftPoints[i];
      const lp2 = leftPoints[i + 1];
      const rp1 = rightPoints[i];
      const rp2 = rightPoints[i + 1];

      // Triangle 1
      vertices.push(lp1.x, lp1.y, lp1.z);
      vertices.push(lp2.x, lp2.y, lp2.z);
      vertices.push(rp1.x, rp1.y, rp1.z);

      // Triangle 2
      vertices.push(lp2.x, lp2.y, lp2.z);
      vertices.push(rp2.x, rp2.y, rp2.z);
      vertices.push(rp1.x, rp1.y, rp1.z);

      // Color (gradient from amber to white)
      const t = i / (minPoints - 1);
      const r = 0.96 * (1 - t * 0.3);
      const g = 0.62 * (1 - t * 0.2);
      const b = 0.04 + t * 0.2;
      for (let v = 0; v < 6; v++) {
        colors.push(r, g, b);
      }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();

    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      shininess: 30,
    });

    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);

    // Add wireframe overlay
    const wireGeometry = new THREE.WireframeGeometry(geometry);
    const wireMaterial = new THREE.LineBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.2,
    });
    const wireframe = new THREE.LineSegments(wireGeometry, wireMaterial);
    group.add(wireframe);

    // Draw profile outlines
    drawProfileOutline(group, leftPoints, 0xff9900);
    drawProfileOutline(group, rightPoints, 0x00ff88);

  }, [geometryData, isLoaded, machineSettings.workWidth, machineSettings.workHeight, machineSettings.workDepth]);

  const handleResetView = () => {
    if (!cameraRef.current) return;
    const w = machineSettings.workWidth;
    const h = machineSettings.workHeight;
    const d = machineSettings.workDepth;
    cameraRef.current.position.set(400, 400, 800);
    cameraRef.current.lookAt(w / 2, h / 2, d / 2);
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e]" dir="rtl">
      {/* Controls */}
      <div className="flex items-center gap-3 px-4 py-3 bg-[#252525] border-b border-[#3d3d3d]">
        <Button
          onClick={handleResetView}
          variant="outline"
          size="sm"
          className="gap-2 border-[#3d3d3d] bg-[#2d2d2d] text-gray-300 hover:bg-[#3d3d3d]"
        >
          <RotateCcw size={14} />
          إعادة تعيين العرض
        </Button>
        <div className="flex items-center gap-4 mr-auto text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-amber-500 inline-block" />
            ملف X-Y (يسار): {leftEntities.length} عنصر
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-green-400 inline-block" />
            ملف U-V (يمين): {rightEntities.length} عنصر
          </span>
          <span className="text-gray-600">
            اسحب للتدوير | عجلة الماوس للتكبير
          </span>
        </div>
      </div>

      {/* 3D Viewport */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden" style={{ minHeight: '400px' }}>
        {false && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500">
            جاري تحميل العرض ثلاثي الأبعاد...
          </div>
        )}
        {isLoaded && leftEntities.length === 0 && rightEntities.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500 pointer-events-none">
            <div className="text-center">
              <Maximize size={48} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">أضف أشكالاً في كل من ملف X-Y وملف U-V لعرض المعاينة</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function drawProfileOutline(group: THREE.Group, points: THREE.Vector3[], color: number) {
  if (points.length < 2) return;
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, linewidth: 2 });
  const line = new THREE.Line(geometry, material);
  group.add(line);
}
