'use client';

import React, { useRef, useEffect, useCallback, useState } from 'react';
import { CADEntity, DrawingTool, Point2D, Layer, CADProfile } from './CADTypes';
import {
  worldToScreen, screenToWorld, hitTest, applyLineStyle,
  snapToGrid as snapToGridFn, snapToEntityEndpoints, snapToEntityMidpoints,
  snapToEntityCenters, snapToNearestEntity, getEntityBounds, distanceBetween,
} from '@/lib/cad-utils';
import { generateId } from '@/lib/cad-utils';

interface CADCanvasProps {
  profile: CADProfile;
  entities: CADEntity[];
  layers: Layer[];
  selectedIds: string[];
  activeTool: DrawingTool;
  snapMode: string;
  showGrid: boolean;
  gridSize: number;
  snapToGrid: boolean;
  onMouseMove: (world: Point2D | null, snap: string | null) => void;
  onAddEntity: (entity: CADEntity) => void;
  onSelectEntity: (id: string | null, additive: boolean) => void;
  onSetViewport: (vp: Partial<CADProfile['viewport']>) => void;
}

interface DrawingState {
  isDrawing: boolean;
  startWorld: Point2D | null;
  currentWorld: Point2D | null;
  polylinePoints: Point2D[];
  isPanning: boolean;
  panStart: Point2D | null;
  panStartViewport: { offsetX: number; offsetY: number; zoom: number } | null;
  moveStart: Point2D | null;
  hoverEntityId: string | null;
}

export default function CADCanvas({
  profile, entities, layers, selectedIds, activeTool, snapMode,
  showGrid, gridSize, snapToGrid,
  onMouseMove, onAddEntity, onSelectEntity, onSetViewport,
}: CADCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const animFrameRef = useRef<number>(0);
  const [canvasSize, setCanvasSize] = useState({ width: 800, height: 600 });
  const drawingRef = useRef<DrawingState>({
    isDrawing: false, startWorld: null, currentWorld: null,
    polylinePoints: [], isPanning: false, panStart: null,
    panStartViewport: null, moveStart: null, hoverEntityId: null,
  });

  // Resize observer
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        setCanvasSize({ width: Math.floor(width), height: Math.floor(height) });
      }
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Get visible entities
  const visibleEntities = entities.filter((e) => {
    const layer = layers.find((l) => l.id === e.layerId);
    return layer?.visible !== false;
  });

  // Snap function
  const applySnap = useCallback((worldPoint: Point2D, threshold: number): { point: Point2D; label: string | null } => {
    let snapPoint = worldPoint;
    let snapLabel: string | null = null;

    // Grid snap
    if (snapToGrid) {
      const gridSnap = snapToGridFn(worldPoint, gridSize);
      if (snapMode === 'grid' || distanceBetween(worldPoint, gridSnap.point) < gridSize * 0.5) {
        snapPoint = gridSnap.point;
        snapLabel = gridSnap.type;
      }
    }

    // Entity snaps (only when not in grid-only mode)
    if (snapMode === 'endpoint') {
      const result = snapToEntityEndpoints(worldPoint, visibleEntities, threshold);
      if (result) { snapPoint = result.point; snapLabel = result.type; }
    } else if (snapMode === 'midpoint') {
      const result = snapToEntityMidpoints(worldPoint, visibleEntities, threshold);
      if (result) { snapPoint = result.point; snapLabel = result.type; }
    } else if (snapMode === 'center') {
      const result = snapToEntityCenters(worldPoint, visibleEntities, threshold);
      if (result) { snapPoint = result.point; snapLabel = result.type; }
    } else if (snapMode === 'nearest') {
      const result = snapToNearestEntity(worldPoint, visibleEntities, threshold);
      if (result) { snapPoint = result.point; snapLabel = result.type; }
    }

    return { point: snapPoint, label: snapLabel };
  }, [snapMode, snapToGrid, gridSize, visibleEntities]);

  // Get mouse world position
  const getMouseWorld = useCallback((e: React.MouseEvent): Point2D => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const screenPoint = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    return screenToWorld(screenPoint, profile.viewport, canvasSize.width, canvasSize.height);
  }, [profile.viewport, canvasSize]);

  // Draw function
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width, height } = canvasSize;
    const { viewport } = profile;
    const ds = drawingRef.current;

    // Clear
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, width, height);

    // Draw grid
    if (showGrid) {
      drawGrid(ctx, viewport, width, height, gridSize);
    }

    // Draw origin axes
    drawOriginAxes(ctx, viewport, width, height);

    // Draw entities
    for (const entity of visibleEntities) {
      const layer = layers.find((l) => l.id === entity.layerId);
      const isSelected = selectedIds.includes(entity.id);
      const isHovered = ds.hoverEntityId === entity.id;
      drawEntity(ctx, entity, layer, isSelected, isHovered, viewport, width, height);
    }

    // Draw preview shape
    if (ds.isDrawing && ds.startWorld && ds.currentWorld) {
      drawPreviewShape(ctx, ds, activeTool, viewport, width, height);
    }

    // Draw polyline in progress
    if (activeTool === 'polyline' && ds.polylinePoints.length > 0 && ds.currentWorld) {
      drawPolylinePreview(ctx, ds.polylinePoints, ds.currentWorld, viewport, width, height);
    }

    // Draw snap indicator
    if (ds.currentWorld && ds.hoverEntityId === null) {
      const { point, label } = applySnap(ds.currentWorld, 10 / viewport.zoom);
      const screenPt = worldToScreen(point, viewport, width, height);
      ctx.beginPath();
      ctx.arc(screenPt.x, screenPt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#f59e0b';
      ctx.fill();
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Draw selection box
    if (ds.isDrawing && ds.startWorld && ds.currentWorld && activeTool === 'select') {
      const s = worldToScreen(ds.startWorld, viewport, width, height);
      const e = worldToScreen(ds.currentWorld, viewport, width, height);
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(Math.min(s.x, e.x), Math.min(s.y, e.y), Math.abs(e.x - s.x), Math.abs(e.y - s.y));
      ctx.fillStyle = 'rgba(59, 130, 246, 0.1)';
      ctx.fillRect(Math.min(s.x, e.x), Math.min(s.y, e.y), Math.abs(e.x - s.x), Math.abs(e.y - s.y));
      ctx.setLineDash([]);
    }
  }, [profile, canvasSize, visibleEntities, layers, selectedIds, showGrid, gridSize, activeTool, applySnap]);

  // Animation loop
  useEffect(() => {
    const loop = () => {
      draw();
      animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [draw]);

  // Mouse handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const world = getMouseWorld(e);
    const ds = drawingRef.current;
    const { point: snappedPoint } = applySnap(world, 10 / profile.viewport.zoom);

    // Middle button pan
    if (e.button === 1) {
      e.preventDefault();
      ds.isPanning = true;
      ds.panStart = { x: e.clientX, y: e.clientY };
      ds.panStartViewport = { ...profile.viewport };
      return;
    }

    if (e.button !== 0) return;

    switch (activeTool) {
      case 'select': {
        // Hit test
        const threshold = 5 / profile.viewport.zoom;
        let hitId: string | null = null;
        for (let i = visibleEntities.length - 1; i >= 0; i--) {
          if (hitTest(world, visibleEntities[i], threshold)) {
            hitId = visibleEntities[i].id;
            break;
          }
        }
        if (hitId) {
          onSelectEntity(hitId, e.shiftKey || e.ctrlKey);
        } else {
          onSelectEntity(null, false);
          ds.isDrawing = true;
          ds.startWorld = world;
          ds.currentWorld = world;
        }
        break;
      }
      case 'move': {
        ds.isDrawing = true;
        ds.moveStart = snappedPoint;
        break;
      }
      case 'line': {
        ds.isDrawing = true;
        ds.startWorld = snappedPoint;
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'polyline': {
        ds.polylinePoints.push(snappedPoint);
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'arc': {
        ds.isDrawing = true;
        ds.startWorld = snappedPoint;
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'circle': {
        ds.isDrawing = true;
        ds.startWorld = snappedPoint;
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'rectangle': {
        ds.isDrawing = true;
        ds.startWorld = snappedPoint;
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'ellipse': {
        ds.isDrawing = true;
        ds.startWorld = snappedPoint;
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'spline': {
        ds.polylinePoints.push(snappedPoint);
        ds.currentWorld = snappedPoint;
        break;
      }
      case 'scissors': {
        const threshold = 5 / profile.viewport.zoom;
        for (let i = visibleEntities.length - 1; i >= 0; i--) {
          if (hitTest(world, visibleEntities[i], threshold)) {
            // We don't delete directly - parent will handle via onSelectEntity
            onSelectEntity(visibleEntities[i].id, false);
            break;
          }
        }
        break;
      }
    }
  }, [activeTool, getMouseWorld, applySnap, profile.viewport, visibleEntities, onSelectEntity]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const world = getMouseWorld(e);
    const ds = drawingRef.current;
    const threshold = 10 / profile.viewport.zoom;

    // Panning
    if (ds.isPanning && ds.panStart && ds.panStartViewport) {
      const dx = (e.clientX - ds.panStart.x) / ds.panStartViewport.zoom;
      const dy = -(e.clientY - ds.panStart.y) / ds.panStartViewport.zoom;
      onSetViewport({
        offsetX: ds.panStartViewport.offsetX - dx,
        offsetY: ds.panStartViewport.offsetY - dy,
      });
      onMouseMove(null, null);
      return;
    }

    const { point: snappedPoint, label } = applySnap(world, threshold);
    ds.currentWorld = snappedPoint;

    // Hover detection
    if (activeTool === 'select' && !ds.isDrawing) {
      let hoverId: string | null = null;
      const hitThreshold = 5 / profile.viewport.zoom;
      for (let i = visibleEntities.length - 1; i >= 0; i--) {
        if (hitTest(world, visibleEntities[i], hitThreshold)) {
          hoverId = visibleEntities[i].id;
          break;
        }
      }
      ds.hoverEntityId = hoverId;
    } else {
      ds.hoverEntityId = null;
    }

    onMouseMove(snappedPoint, label);
  }, [getMouseWorld, applySnap, profile.viewport, activeTool, visibleEntities, onSetViewport, onMouseMove]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    const ds = drawingRef.current;
    const { viewport } = profile;

    // End panning
    if (ds.isPanning) {
      ds.isPanning = false;
      ds.panStart = null;
      ds.panStartViewport = null;
      return;
    }

    if (e.button !== 0) return;

    const world = ds.currentWorld;
    const start = ds.startWorld;
    if (!world || !start && activeTool !== 'polyline' && activeTool !== 'spline') {
      ds.isDrawing = false;
      return;
    }

    const defaultLayer = layers.find(l => l.visible && !l.locked) || layers[0];

    switch (activeTool) {
      case 'select': {
        if (ds.isDrawing && start) {
          // Selection box - select entities within box
          const x1 = Math.min(start.x, world.x);
          const y1 = Math.min(start.y, world.y);
          const x2 = Math.max(start.x, world.x);
          const y2 = Math.max(start.y, world.y);
          if (Math.abs(x2 - x1) > 1 || Math.abs(y2 - y1) > 1) {
            const boxSelected = visibleEntities
              .filter(ent => {
                const bounds = getEntityBounds(ent);
                if (!bounds) return false;
                return bounds.minX >= x1 && bounds.maxX <= x2 && bounds.minY >= y1 && bounds.maxY <= y2;
              })
              .map(ent => ent.id);
            // For simplicity, we'll just notify about the first one or all
            if (boxSelected.length > 0) {
              onSelectEntity(boxSelected[0], false);
            }
          }
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'line': {
        if (ds.isDrawing && start && distanceBetween(start, world) > 0.5) {
          onAddEntity({
            id: generateId(), type: 'line', layerId: defaultLayer.id,
            start: { ...start }, end: { ...world },
          });
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'polyline': {
        // Double click or right click to finish - handled in handleDoubleClick
        break;
      }
      case 'arc': {
        if (ds.isDrawing && start && distanceBetween(start, world) > 0.5) {
          const radius = distanceBetween(start, world);
          const endAngle = Math.atan2(world.y - start.y, world.x - start.x);
          onAddEntity({
            id: generateId(), type: 'arc', layerId: defaultLayer.id,
            center: { ...start }, radius,
            startAngle: 0, endAngle,
          });
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'circle': {
        if (ds.isDrawing && start && distanceBetween(start, world) > 0.5) {
          const radius = distanceBetween(start, world);
          onAddEntity({
            id: generateId(), type: 'circle', layerId: defaultLayer.id,
            center: { ...start }, radius,
          });
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'rectangle': {
        if (ds.isDrawing && start && distanceBetween(start, world) > 0.5) {
          onAddEntity({
            id: generateId(), type: 'rectangle', layerId: defaultLayer.id,
            start: { ...start }, end: { ...world }, cornerRadius: 0,
          });
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'ellipse': {
        if (ds.isDrawing && start && distanceBetween(start, world) > 0.5) {
          const radiusX = Math.abs(world.x - start.x);
          const radiusY = Math.abs(world.y - start.y);
          if (radiusX > 0.5 && radiusY > 0.5) {
            onAddEntity({
              id: generateId(), type: 'ellipse', layerId: defaultLayer.id,
              center: { ...start }, radiusX, radiusY, rotation: 0,
            });
          }
        }
        ds.isDrawing = false;
        ds.startWorld = null;
        break;
      }
      case 'spline': {
        // Double click to finish
        break;
      }
      case 'move': {
        ds.isDrawing = false;
        ds.moveStart = null;
        break;
      }
    }
  }, [activeTool, profile, layers, visibleEntities, onAddEntity, onSelectEntity]);

  const handleDoubleClick = useCallback(() => {
    const ds = drawingRef.current;
    const defaultLayer = layers.find(l => l.visible && !l.locked) || layers[0];

    if (activeTool === 'polyline' && ds.polylinePoints.length >= 2) {
      onAddEntity({
        id: generateId(), type: 'polyline', layerId: defaultLayer.id,
        points: [...ds.polylinePoints], closed: false,
      });
      ds.polylinePoints = [];
    } else if (activeTool === 'spline' && ds.polylinePoints.length >= 2) {
      onAddEntity({
        id: generateId(), type: 'spline', layerId: defaultLayer.id,
        controlPoints: [...ds.polylinePoints], tension: 0.5,
      });
      ds.polylinePoints = [];
    }
  }, [activeTool, layers, onAddEntity]);

  // Mouse wheel zoom
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const zoomFactor = e.deltaY < 0 ? 1.1 : 0.9;
    const newZoom = Math.max(0.01, Math.min(100, profile.viewport.zoom * zoomFactor));
    onSetViewport({ zoom: newZoom });
  }, [profile.viewport, onSetViewport]);

  // Context menu prevention
  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const ds = drawingRef.current;
    const defaultLayer = layers.find(l => l.visible && !l.locked) || layers[0];

    if (activeTool === 'polyline' && ds.polylinePoints.length >= 2) {
      onAddEntity({
        id: generateId(), type: 'polyline', layerId: defaultLayer.id,
        points: [...ds.polylinePoints], closed: false,
      });
      ds.polylinePoints = [];
    } else if (activeTool === 'spline' && ds.polylinePoints.length >= 2) {
      onAddEntity({
        id: generateId(), type: 'spline', layerId: defaultLayer.id,
        controlPoints: [...ds.polylinePoints], tension: 0.5,
      });
      ds.polylinePoints = [];
    }
  }, [activeTool, layers, onAddEntity]);

  return (
    <div ref={containerRef} className="flex-1 relative overflow-hidden cursor-crosshair">
      <canvas
        ref={canvasRef}
        width={canvasSize.width}
        height={canvasSize.height}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onDoubleClick={handleDoubleClick}
        onWheel={handleWheel}
        onContextMenu={handleContextMenu}
        className="absolute inset-0"
        style={{ cursor: activeTool === 'select' ? 'default' : 'crosshair' }}
      />
      {/* Profile indicator overlay */}
      <div className="absolute top-3 left-3 px-3 py-1 rounded bg-black/60 text-xs text-gray-400 backdrop-blur-sm border border-[#3d3d3d]/50">
        {profile.type === 'xy' ? 'ملف X-Y (يسار)' : 'ملف U-V (يمين)'}
      </div>
    </div>
  );
}

// ==================== DRAWING FUNCTIONS ====================

function drawGrid(
  ctx: CanvasRenderingContext2D,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  width: number, height: number, gridSize: number
) {
  const { zoom, offsetX, offsetY } = viewport;

  // Calculate visible range in world coordinates
  const topLeft = screenToWorld({ x: 0, y: 0 }, viewport, width, height);
  const bottomRight = screenToWorld({ x: width, y: height }, viewport, width, height);

  const minX = Math.floor(topLeft.x / gridSize) * gridSize;
  const maxX = Math.ceil(bottomRight.x / gridSize) * gridSize;
  const minY = Math.floor(bottomRight.y / gridSize) * gridSize;
  const maxY = Math.ceil(topLeft.y / gridSize) * gridSize;

  // Don't draw too many grid lines
  const lineCount = ((maxX - minX) / gridSize + 1) * ((maxY - minY) / gridSize + 1);
  if (lineCount > 10000) return;

  // Minor grid
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([]);
  ctx.beginPath();

  for (let x = minX; x <= maxX; x += gridSize) {
    const screen = worldToScreen({ x, y: 0 }, viewport, width, height);
    ctx.moveTo(screen.x, 0);
    ctx.lineTo(screen.x, height);
  }
  for (let y = minY; y <= maxY; y += gridSize) {
    const screen = worldToScreen({ x: 0, y }, viewport, width, height);
    ctx.moveTo(0, screen.y);
    ctx.lineTo(width, screen.y);
  }
  ctx.stroke();

  // Major grid (every 5 grid units)
  const majorSize = gridSize * 5;
  const mMinX = Math.floor(topLeft.x / majorSize) * majorSize;
  const mMaxX = Math.ceil(bottomRight.x / majorSize) * majorSize;
  const mMinY = Math.floor(bottomRight.y / majorSize) * majorSize;
  const mMaxY = Math.ceil(topLeft.y / majorSize) * majorSize;

  ctx.strokeStyle = '#2a2a2a';
  ctx.lineWidth = 1;
  ctx.beginPath();

  for (let x = mMinX; x <= mMaxX; x += majorSize) {
    const screen = worldToScreen({ x, y: 0 }, viewport, width, height);
    ctx.moveTo(screen.x, 0);
    ctx.lineTo(screen.x, height);
  }
  for (let y = mMinY; y <= mMaxY; y += majorSize) {
    const screen = worldToScreen({ x: 0, y }, viewport, width, height);
    ctx.moveTo(0, screen.y);
    ctx.lineTo(width, screen.y);
  }
  ctx.stroke();
}

function drawOriginAxes(
  ctx: CanvasRenderingContext2D,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  width: number, height: number
) {
  const origin = worldToScreen({ x: 0, y: 0 }, viewport, width, height);

  // X axis (red)
  ctx.strokeStyle = '#cc3333';
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(0, origin.y);
  ctx.lineTo(width, origin.y);
  ctx.stroke();

  // Y axis (green)
  ctx.strokeStyle = '#33cc33';
  ctx.beginPath();
  ctx.moveTo(origin.x, 0);
  ctx.lineTo(origin.x, height);
  ctx.stroke();

  // Origin point
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(origin.x, origin.y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  entity: CADEntity,
  layer: Layer | undefined,
  isSelected: boolean,
  isHovered: boolean,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  width: number, height: number
) {
  const color = entity.color || layer?.color || '#ffffff';
  const lw = entity.lineWidth || layer?.lineWidth || 1;
  const lt = entity.lineType || layer?.lineType || 'solid';

  ctx.strokeStyle = color;
  applyLineStyle(ctx, lt, lw * viewport.zoom);

  if (isSelected) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = (lw + 1.5) * viewport.zoom;
  } else if (isHovered) {
    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = (lw + 0.5) * viewport.zoom;
  }

  ctx.fillStyle = 'transparent';
  ctx.beginPath();

  switch (entity.type) {
    case 'line': {
      const s = worldToScreen(entity.start, viewport, width, height);
      const e = worldToScreen(entity.end, viewport, width, height);
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      // Draw endpoints
      drawEndpoint(ctx, s, isSelected);
      drawEndpoint(ctx, e, isSelected);
      break;
    }
    case 'polyline': {
      if (entity.points.length < 2) break;
      const first = worldToScreen(entity.points[0], viewport, width, height);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < entity.points.length; i++) {
        const p = worldToScreen(entity.points[i], viewport, width, height);
        ctx.lineTo(p.x, p.y);
      }
      if (entity.closed) ctx.closePath();
      ctx.stroke();
      break;
    }
    case 'circle': {
      const c = worldToScreen(entity.center, viewport, width, height);
      const r = entity.radius * viewport.zoom;
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.stroke();
      // Center point
      drawEndpoint(ctx, c, isSelected);
      break;
    }
    case 'arc': {
      const c = worldToScreen(entity.center, viewport, width, height);
      const r = entity.radius * viewport.zoom;
      // Canvas uses clockwise positive, but we negate Y
      ctx.arc(c.x, c.y, r, -entity.startAngle, -entity.endAngle, true);
      ctx.stroke();
      drawEndpoint(ctx, c, isSelected);
      break;
    }
    case 'rectangle': {
      const x1 = Math.min(entity.start.x, entity.end.x);
      const y1 = Math.min(entity.start.y, entity.end.y);
      const x2 = Math.max(entity.start.x, entity.end.x);
      const y2 = Math.max(entity.start.y, entity.end.y);
      const tl = worldToScreen({ x: x1, y: y2 }, viewport, width, height);
      const br = worldToScreen({ x: x2, y: y1 }, viewport, width, height);
      ctx.strokeRect(tl.x, tl.y, br.x - tl.x, br.y - tl.y);
      break;
    }
    case 'ellipse': {
      const c = worldToScreen(entity.center, viewport, width, height);
      const rx = entity.radiusX * viewport.zoom;
      const ry = entity.radiusY * viewport.zoom;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(-entity.rotation);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      drawEndpoint(ctx, c, isSelected);
      break;
    }
    case 'spline': {
      if (entity.controlPoints.length < 2) break;
      // Draw as polyline approximation using catmull-rom
      const pts = entity.controlPoints.map(p => worldToScreen(p, viewport, width, height));
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[Math.min(pts.length - 1, i + 1)];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
      }
      ctx.stroke();
      // Draw control points
      for (const p of pts) {
        drawEndpoint(ctx, p, isSelected);
      }
      break;
    }
    case 'text': {
      const p = worldToScreen(entity.position, viewport, width, height);
      ctx.fillStyle = color;
      ctx.font = `${entity.fontSize * viewport.zoom}px sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillText(entity.content, p.x, p.y);
      ctx.fillStyle = 'transparent';
      break;
    }
  }

  ctx.setLineDash([]);
}

function drawEndpoint(ctx: CanvasRenderingContext2D, point: { x: number; y: number }, highlight: boolean) {
  ctx.beginPath();
  ctx.arc(point.x, point.y, highlight ? 4 : 2.5, 0, Math.PI * 2);
  ctx.fillStyle = highlight ? '#f59e0b' : '#666';
  ctx.fill();
  if (highlight) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawPreviewShape(
  ctx: CanvasRenderingContext2D,
  ds: DrawingState,
  tool: DrawingTool,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  width: number, height: number
) {
  if (!ds.startWorld || !ds.currentWorld) return;

  ctx.strokeStyle = '#f59e0b80';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();

  const s = worldToScreen(ds.startWorld, viewport, width, height);
  const e = worldToScreen(ds.currentWorld, viewport, width, height);

  switch (tool) {
    case 'line':
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(e.x, e.y);
      ctx.stroke();
      break;
    case 'arc': {
      const c = s;
      const r = distanceBetween(ds.startWorld, ds.currentWorld) * viewport.zoom;
      ctx.arc(c.x, c.y, r, 0, Math.atan2(-(e.y - s.y), e.x - s.x), true);
      ctx.stroke();
      break;
    }
    case 'circle': {
      const r = distanceBetween(ds.startWorld, ds.currentWorld) * viewport.zoom;
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'rectangle': {
      ctx.strokeRect(Math.min(s.x, e.x), Math.min(s.y, e.y), Math.abs(e.x - s.x), Math.abs(e.y - s.y));
      break;
    }
    case 'ellipse': {
      const rx = Math.abs(e.x - s.x);
      const ry = Math.abs(e.y - s.y);
      ctx.ellipse(s.x, s.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
  }

  ctx.setLineDash([]);

  // Dimension indicator
  const dist = distanceBetween(ds.startWorld, ds.currentWorld);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${dist.toFixed(1)}mm`, (s.x + e.x) / 2, (s.y + e.y) / 2 - 10);
}

function drawPolylinePreview(
  ctx: CanvasRenderingContext2D,
  points: Point2D[],
  currentPoint: Point2D,
  viewport: { offsetX: number; offsetY: number; zoom: number },
  width: number, height: number
) {
  if (points.length === 0) return;
  ctx.strokeStyle = '#f59e0b80';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 4]);
  ctx.beginPath();

  const first = worldToScreen(points[0], viewport, width, height);
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i++) {
    const p = worldToScreen(points[i], viewport, width, height);
    ctx.lineTo(p.x, p.y);
  }
  const current = worldToScreen(currentPoint, viewport, width, height);
  ctx.lineTo(current.x, current.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Draw points
  for (const p of points) {
    const sp = worldToScreen(p, viewport, width, height);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2);
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
  }
}
