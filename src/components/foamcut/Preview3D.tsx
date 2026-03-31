'use client';

import React, { useRef, useEffect, useMemo, useState, useCallback } from 'react';
import * as THREE from 'three';
import { CADEntity, MachineSettings } from './CADTypes';
import { entityToPolylinePoints } from '@/lib/cad-utils';
import { Button } from '@/components/ui/button';
import { RotateCcw, Maximize, Box } from 'lucide-react';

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
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Create geometry data from entities
  const geometryData = useMemo(() => {
    try {
      const leftPointArrays: THREE.Vector3[][] = [];
      for (const entity of leftEntities) {
        const pts = entityToPolylinePoints(entity);
        if (pts.length >= 2) {
          const vec3pts = pts.map(p => new THREE.Vector3(p.x, p.y, 0));
          leftPointArrays.push(vec3pts);
        }
      }

      const rightPointArrays: THREE.Vector3[][] = [];
      for (const entity of rightEntities) {
        const pts = entityToPolylinePoints(entity);
        if (pts.length >= 2) {
          const vec3pts = pts.map(p => new THREE.Vector3(p.x, p.y, machineSettings.workDepth));
          rightPointArrays.push(vec3pts);
        }
      }

      // Flatten into single arrays for the surface mesh
      const leftPoints = leftPointArrays.flat();
      const rightPoints = rightPointArrays.flat();

      return { leftPoints, rightPoints, leftPointArrays, rightPointArrays };
    } catch (err) {
      console.error('Error creating geometry data:', err);
      return { leftPoints: [], rightPoints: [], leftPointArrays: [], rightPointArrays: [] };
    }
  }, [leftEntities, rightEntities, machineSettings.workDepth]);

  // Initialize Three.js scene (runs once)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || container.clientWidth === 0 || container.clientHeight === 0) return;

    let disposed = false;

    try {
      // Scene
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x1a1a1a);
      scene.fog = new THREE.Fog(0x1a1a1a, 3000, 6000);
      sceneRef.current = scene;

      // Camera
      const aspect = container.clientWidth / container.clientHeight;
      const camera = new THREE.PerspectiveCamera(45, aspect, 1, 10000);
      camera.position.set(800, 600, 1200);
      cameraRef.current = camera;

      // Renderer
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      // Lights
      const ambientLight = new THREE.AmbientLight(0x606060, 2.5);
      scene.add(ambientLight);

      const dirLight = new THREE.DirectionalLight(0xffffff, 3);
      dirLight.position.set(500, 800, 1000);
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.width = 1024;
      dirLight.shadow.mapSize.height = 1024;
      scene.add(dirLight);

      const fillLight = new THREE.DirectionalLight(0x4488ff, 1.5);
      fillLight.position.set(-500, 200, -500);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xff8844, 0.8);
      rimLight.position.set(0, -500, 500);
      scene.add(rimLight);

      // Grid helper
      const gridHelper = new THREE.GridHelper(2000, 40, 0x444444, 0x2a2a2a);
      gridHelper.position.set(0, 0, 0);
      scene.add(gridHelper);

      // Axes helper
      const axesHelper = new THREE.AxesHelper(300);
      axesHelper.position.set(0, 0, 0);
      scene.add(axesHelper);

      // Machine boundary box
      const w = machineSettings.workWidth;
      const h = machineSettings.workHeight;
      const d = machineSettings.workDepth;
      const boxGeom = new THREE.BoxGeometry(w, h, d);
      const boxEdges = new THREE.EdgesGeometry(boxGeom);
      const boxMat = new THREE.LineBasicMaterial({
        color: 0x555555,
        transparent: true,
        opacity: 0.5,
      });
      const boxMesh = new THREE.LineSegments(boxEdges, boxMat);
      boxMesh.position.set(w / 2, h / 2, d / 2);
      scene.add(boxMesh);

      // Dimension labels
      addDimensionLine(scene, new THREE.Vector3(0, -30, 0), new THREE.Vector3(w, -30, 0), 0xff4444, `${w}mm`);
      addDimensionLine(scene, new THREE.Vector3(-30, 0, 0), new THREE.Vector3(-30, h, 0), 0x44ff44, `${h}mm`);

      // Mesh group for foam shapes
      const meshGroup = new THREE.Group();
      scene.add(meshGroup);
      meshGroupRef.current = meshGroup;

      // Camera target
      const target = new THREE.Vector3(w / 2, h / 2, d / 2);
      camera.lookAt(target);

      // Orbit controls (manual implementation)
      let isDragging = false;
      let isPanning = false;
      let prevMouse = { x: 0, y: 0 };
      let spherical = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
      let panOffset = new THREE.Vector3();

      const onMouseDown = (e: MouseEvent) => {
        if (e.button === 0) isDragging = true;
        if (e.button === 1 || e.button === 2) isPanning = true;
        prevMouse = { x: e.clientX, y: e.clientY };
      };

      const onMouseMove = (e: MouseEvent) => {
        const dx = e.clientX - prevMouse.x;
        const dy = e.clientY - prevMouse.y;
        prevMouse = { x: e.clientX, y: e.clientY };

        if (isDragging) {
          spherical.theta -= dx * 0.008;
          spherical.phi = Math.max(0.1, Math.min(Math.PI - 0.1, spherical.phi - dy * 0.008));

          const radius = Math.max(100, spherical.radius);
          const pos = new THREE.Vector3().setFromSpherical(new THREE.Spherical(radius, spherical.phi, spherical.theta));
          camera.position.copy(pos.add(target).add(panOffset));
          camera.lookAt(target.clone().add(panOffset));
        }

        if (isPanning) {
          const panSpeed = spherical.radius * 0.002;
          const right = new THREE.Vector3();
          const up = new THREE.Vector3(0, 1, 0);
          camera.getWorldDirection(right);
          right.cross(up).normalize();

          panOffset.add(right.multiplyScalar(-dx * panSpeed));
          panOffset.y += dy * panSpeed;

          camera.position.copy(
            new THREE.Vector3().setFromSpherical(new THREE.Spherical(Math.max(100, spherical.radius), spherical.phi, spherical.theta))
              .add(target).add(panOffset)
          );
          camera.lookAt(target.clone().add(panOffset));
        }
      };

      const onMouseUp = () => {
        isDragging = false;
        isPanning = false;
      };

      const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        spherical.radius = Math.max(100, Math.min(5000, spherical.radius * (1 + e.deltaY * 0.001)));
        const pos = new THREE.Vector3().setFromSpherical(new THREE.Spherical(Math.max(100, spherical.radius), spherical.phi, spherical.theta));
        camera.position.copy(pos.add(target).add(panOffset));
        camera.lookAt(target.clone().add(panOffset));
      };

      const domElement = renderer.domElement;
      domElement.addEventListener('mousedown', onMouseDown);
      domElement.addEventListener('contextmenu', (e) => e.preventDefault());
      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
      domElement.addEventListener('wheel', onWheel, { passive: false });

      // Resize handler
      const onResize = () => {
        if (!container || disposed) return;
        const width = container.clientWidth;
        const height = container.clientHeight;
        if (width === 0 || height === 0) return;
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height);
      };

      const resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(container);

      // Animation loop
      const animate = () => {
        if (disposed) return;
        frameRef.current = requestAnimationFrame(animate);
        renderer.render(scene, camera);
      };
      animate();

      setIsLoaded(true);
      setError(null);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameRef.current);
        domElement.removeEventListener('mousedown', onMouseDown);
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('mouseup', onMouseUp);
        domElement.removeEventListener('wheel', onWheel);
        resizeObserver.disconnect();
        renderer.dispose();
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach(m => m.dispose());
            } else {
              obj.material.dispose();
            }
          }
        });
        if (container.contains(renderer.domElement)) {
          container.removeChild(renderer.domElement);
        }
      };
    } catch (err) {
      console.error('Three.js initialization error:', err);
      setError('Failed to initialize 3D view: ' + (err instanceof Error ? err.message : String(err)));
    }
  }, [machineSettings.workWidth, machineSettings.workHeight, machineSettings.workDepth]);

  // Update foam mesh when geometry data changes
  useEffect(() => {
    const group = meshGroupRef.current;
    if (!group || !isLoaded) return;

    try {
      // Clear existing meshes
      while (group.children.length > 0) {
        const child = group.children[0];
        if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments || child instanceof THREE.Line) {
          child.geometry?.dispose();
          if (child.material instanceof THREE.Material) {
            child.material.dispose();
          }
        }
        group.remove(child);
      }

      const { leftPoints, rightPoints, leftPointArrays, rightPointArrays } = geometryData;
      const d = machineSettings.workDepth;

      // Draw profile outlines (always visible if entities exist)
      for (const pts of leftPointArrays) {
        if (pts.length >= 2) drawProfileOutline(group, pts, 0xff9900);
      }
      for (const pts of rightPointArrays) {
        if (pts.length >= 2) drawProfileOutline(group, pts, 0x00ff88);
      }

      if (leftPoints.length < 2 || rightPoints.length < 2) {
        // Show placeholder foam block
        const placeholderGeom = new THREE.BoxGeometry(
          machineSettings.workWidth * 0.6,
          machineSettings.workHeight * 0.6,
          d * 0.5,
        );
        const placeholderMat = new THREE.MeshPhongMaterial({
          color: 0xf5f0e0,
          transparent: true,
          opacity: 0.15,
          side: THREE.DoubleSide,
        });
        const placeholder = new THREE.Mesh(placeholderGeom, placeholderMat);
        placeholder.position.set(
          machineSettings.workWidth / 2,
          machineSettings.workHeight / 2,
          d / 2,
        );
        group.add(placeholder);
        return;
      }

      // Create 3D foam mesh by connecting left and right profiles
      createFoamMesh(group, leftPoints, rightPoints, d);

    } catch (err) {
      console.error('Error updating 3D mesh:', err);
    }
  }, [geometryData, isLoaded, machineSettings]);

  const handleResetView = useCallback(() => {
    if (!cameraRef.current) return;
    const w = machineSettings.workWidth;
    const h = machineSettings.workHeight;
    const d = machineSettings.workDepth;
    const target = new THREE.Vector3(w / 2, h / 2, d / 2);
    cameraRef.current.position.set(
      target.x + 800,
      target.y + 600,
      target.z + 1200,
    );
    cameraRef.current.lookAt(target);
  }, [machineSettings]);

  if (error) {
    return (
      <div className="flex flex-col h-full bg-[#1e1e1e]" dir="rtl">
        <div className="flex items-center gap-3 px-4 py-3 bg-[#252525] border-b border-[#3d3d3d]">
          <Box size={16} className="text-red-400" />
          <span className="text-sm text-red-400">خطأ في العرض ثلاثي الأبعاد</span>
        </div>
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center text-gray-500">
            <p className="text-sm">{error}</p>
            <Button
              onClick={() => { setError(null); setIsLoaded(false); }}
              variant="outline"
              size="sm"
              className="mt-3 border-[#3d3d3d] bg-[#2d2d2d] text-gray-300"
            >
              إعادة المحاولة
            </Button>
          </div>
        </div>
      </div>
    );
  }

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
            <span className="w-3 h-0.5 bg-amber-500 inline-block rounded" />
            ملف X-Y (يسار): {leftEntities.length} عنصر
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 bg-green-400 inline-block rounded" />
            ملف U-V (يمين): {rightEntities.length} عنصر
          </span>
          <span className="text-gray-600">
            اسحب للتدوير | زر وسط للتحريك | عجلة الماوس للتكبير
          </span>
        </div>
      </div>

      {/* 3D Viewport */}
      <div ref={containerRef} className="flex-1 relative overflow-hidden" style={{ minHeight: '400px' }}>
        {!isLoaded && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500 z-10">
            <div className="text-center">
              <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm">جاري تحميل العرض ثلاثي الأبعاد...</p>
            </div>
          </div>
        )}
        {isLoaded && leftEntities.length === 0 && rightEntities.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-gray-500 pointer-events-none z-10">
            <div className="text-center">
              <Maximize size={48} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">أضف أشكالاً في تبويب التصميم CAD لعرض المعاينة ثلاثية الأبعاد</p>
              <p className="text-xs text-gray-600 mt-2">
                ارسم في ملف X-Y وملف U-V لإنشاء شكل فوم ثلاثي الأبعاد
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ==================== HELPER FUNCTIONS ====================

function createFoamMesh(
  group: THREE.Group,
  leftPoints: THREE.Vector3[],
  rightPoints: THREE.Vector3[],
  depth: number,
) {
  const maxPoints = Math.max(leftPoints.length, rightPoints.length);
  const minPoints = Math.min(leftPoints.length, rightPoints.length);

  // If profiles have different point counts, resample the shorter one
  let lPoints = leftPoints;
  let rPoints = rightPoints;

  if (leftPoints.length !== rightPoints.length && leftPoints.length >= 2 && rightPoints.length >= 2) {
    // Resample both to the same count
    const targetCount = Math.max(leftPoints.length, rightPoints.length);
    lPoints = resamplePoints(leftPoints, targetCount);
    rPoints = resamplePoints(rightPoints, targetCount);
  }

  const count = Math.min(lPoints.length, rPoints.length);
  if (count < 2) return;

  // Build triangle mesh
  const geometry = new THREE.BufferGeometry();
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];

  for (let i = 0; i < count - 1; i++) {
    const lp1 = lPoints[i];
    const lp2 = lPoints[i + 1];
    const rp1 = rPoints[i];
    const rp2 = rPoints[i + 1];

    // Triangle 1: lp1, lp2, rp1
    vertices.push(lp1.x, lp1.y, lp1.z);
    vertices.push(lp2.x, lp2.y, lp2.z);
    vertices.push(rp1.x, rp1.y, rp1.z);

    // Triangle 2: lp2, rp2, rp1
    vertices.push(lp2.x, lp2.y, lp2.z);
    vertices.push(rp2.x, rp2.y, rp2.z);
    vertices.push(rp1.x, rp1.y, rp1.z);

    // UVs
    const u0 = i / (count - 1);
    const u1 = (i + 1) / (count - 1);
    uvs.push(u0, 0, u1, 0, u0, 1);
    uvs.push(u1, 0, u1, 1, u0, 1);
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();

  // Foam material - warm color to look like actual foam
  const material = new THREE.MeshPhongMaterial({
    color: 0xf5f0e0,
    specular: 0x222222,
    shininess: 15,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.8,
    flatShading: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Wireframe overlay
  const wireGeometry = new THREE.WireframeGeometry(geometry);
  const wireMaterial = new THREE.LineBasicMaterial({
    color: 0xd4a030,
    transparent: true,
    opacity: 0.15,
  });
  const wireframe = new THREE.LineSegments(wireGeometry, wireMaterial);
  group.add(wireframe);

  // Left face (z=0)
  createFaceMesh(group, lPoints, 0xff9900, 0.4);
  // Right face (z=depth)
  createFaceMesh(group, rPoints, 0x00ff88, 0.4);
}

function createFaceMesh(group: THREE.Group, points: THREE.Vector3[], color: number, opacity: number) {
  if (points.length < 3) return;

  // Create a triangulated face from the outline points
  // Use a simple fan triangulation for convex shapes, or ear-clipping for concave
  const geometry = new THREE.BufferGeometry();

  // Simple fan triangulation from centroid
  const centroid = new THREE.Vector3(0, 0, 0);
  for (const p of points) centroid.add(p);
  centroid.divideScalar(points.length);

  const vertices: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    vertices.push(centroid.x, centroid.y, centroid.z);
    vertices.push(points[i].x, points[i].y, points[i].z);
    vertices.push(points[i + 1].x, points[i + 1].y, points[i + 1].z);
  }

  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshPhongMaterial({
    color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geometry, material);
  group.add(mesh);
}

function resamplePoints(points: THREE.Vector3[], targetCount: number): THREE.Vector3[] {
  if (points.length < 2) return points;

  // Calculate total length
  let totalLength = 0;
  const lengths: number[] = [0];
  for (let i = 1; i < points.length; i++) {
    totalLength += points[i].distanceTo(points[i - 1]);
    lengths.push(totalLength);
  }

  if (totalLength === 0) return points;

  const result: THREE.Vector3[] = [];
  for (let i = 0; i < targetCount; i++) {
    const targetDist = (totalLength * i) / (targetCount - 1);

    // Find segment
    let segIdx = 0;
    for (let j = 1; j < lengths.length; j++) {
      if (lengths[j] >= targetDist) {
        segIdx = j - 1;
        break;
      }
      segIdx = j - 1;
    }

    const segLength = lengths[segIdx + 1] - lengths[segIdx];
    const t = segLength > 0 ? (targetDist - lengths[segIdx]) / segLength : 0;

    const p = new THREE.Vector3().lerpVectors(points[segIdx], points[segIdx + 1], t);
    result.push(p);
  }

  return result;
}

function drawProfileOutline(group: THREE.Group, points: THREE.Vector3[], color: number) {
  if (points.length < 2) return;
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({
    color,
    linewidth: 2,
  });
  const line = new THREE.Line(geometry, material);
  group.add(line);

  // Draw endpoint markers
  const markerGeom = new THREE.SphereGeometry(3, 8, 8);
  const markerMat = new THREE.MeshBasicMaterial({ color });
  const startMarker = new THREE.Mesh(markerGeom, markerMat);
  startMarker.position.copy(points[0]);
  group.add(startMarker);

  const endMarker = new THREE.Mesh(markerGeom.clone(), markerMat.clone());
  endMarker.position.copy(points[points.length - 1]);
  group.add(endMarker);
}

function addDimensionLine(
  scene: THREE.Scene,
  start: THREE.Vector3,
  end: THREE.Vector3,
  color: number,
  label: string,
) {
  const points = [start, end];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5 });
  const line = new THREE.Line(geometry, material);
  scene.add(line);

  // Add tick marks at ends
  const tickLen = 15;
  const dir = new THREE.Vector3().subVectors(end, start).normalize();
  const tickGeom = new THREE.BufferGeometry();
  const tick1 = [start.clone(), start.clone().add(dir.clone().multiplyScalar(tickLen))];
  const tick2 = [end.clone(), end.clone().sub(dir.clone().multiplyScalar(tickLen))];
  tickGeom.setFromPoints([...tick1, ...tick2]);
  const tickMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.3 });
  scene.add(new THREE.LineSegments(tickGeom, tickMat));
}
