'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  CADEntity, CADProfile, CADState, DrawingTool, SnapMode,
  ProfileType, Layer, MachineSettings, GCodeSettings, Point2D,
} from '@/components/foamcut/CADTypes';
import {
  generateId, createDefaultProfile, cloneEntity,
  DEFAULT_MACHINE_SETTINGS, DEFAULT_GCODE_SETTINGS,
} from '@/lib/cad-utils';

const initialLeftProfile = createDefaultProfile('xy');
const initialRightProfile = createDefaultProfile('uv');

const INITIAL_STATE: CADState = {
  leftProfile: initialLeftProfile,
  rightProfile: initialRightProfile,
  activeProfile: 'xy',
  selectedIds: [],
  activeTool: 'select',
  snapMode: 'endpoint',
  machineSettings: { ...DEFAULT_MACHINE_SETTINGS },
  gcodeSettings: { ...DEFAULT_GCODE_SETTINGS },
  showGrid: true,
  gridSize: 10,
  snapToGrid: true,
  zoomLevel: 1,
};

export interface CADActions {
  state: CADState;
  stateRef: React.MutableRefObject<CADState>;

  // Profile
  setActiveProfile: (profile: ProfileType) => void;
  getActiveProfile: () => CADProfile;

  // Entities
  addEntity: (entity: CADEntity) => void;
  addEntities: (entities: CADEntity[]) => void;
  updateEntity: (id: string, updates: Partial<CADEntity>) => void;
  deleteEntity: (id: string) => void;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  getEntity: (id: string) => CADEntity | undefined;

  // Selection
  setSelectedIds: (ids: string[]) => void;
  addToSelection: (id: string) => void;
  clearSelection: () => void;
  selectAll: () => void;

  // Tools
  setActiveTool: (tool: DrawingTool) => void;
  setSnapMode: (mode: SnapMode) => void;

  // Viewport
  setViewport: (viewport: Partial<CADProfile['viewport']>) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;

  // Layers
  addLayer: (layer: Layer) => void;
  updateLayer: (id: string, updates: Partial<Layer>) => void;
  deleteLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  toggleLayerLock: (id: string) => void;

  // Settings
  setMachineSettings: (settings: Partial<MachineSettings>) => void;
  setGCodeSettings: (settings: Partial<GCodeSettings>) => void;

  // Grid
  setShowGrid: (show: boolean) => void;
  setGridSize: (size: number) => void;
  setSnapToGrid: (snap: boolean) => void;

  // File
  clearAll: () => void;
  loadProfile: (profile: ProfileType, entities: CADEntity[]) => void;
  moveSelectedEntities: (dx: number, dy: number) => void;
  rotateSelectedEntities: (angle: number, center: Point2D) => void;
}

export function useCADState(): CADActions {
  const [state, setStateRaw] = useState<CADState>(INITIAL_STATE);
  const stateRef = useRef<CADState>(INITIAL_STATE);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const setState = useCallback((updater: CADState | ((prev: CADState) => CADState)) => {
    setStateRaw((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      return next;
    });
  }, []);

  const getActiveProfile = useCallback(() => {
    return stateRef.current.activeProfile === 'xy'
      ? stateRef.current.leftProfile
      : stateRef.current.rightProfile;
  }, []);

  const setActiveProfile = useCallback((profile: ProfileType) => {
    setState((prev) => ({ ...prev, activeProfile: profile, selectedIds: [] }));
  }, [setState]);

  const updateProfileEntities = useCallback((updater: (entities: CADEntity[]) => CADEntity[]) => {
    setState((prev) => {
      const isXY = prev.activeProfile === 'xy';
      const profile = isXY ? prev.leftProfile : prev.rightProfile;
      const newEntities = updater(profile.entities);
      if (isXY) {
        return { ...prev, leftProfile: { ...prev.leftProfile, entities: newEntities } };
      } else {
        return { ...prev, rightProfile: { ...prev.rightProfile, entities: newEntities } };
      }
    });
  }, [setState]);

  const addEntity = useCallback((entity: CADEntity) => {
    updateProfileEntities((entities) => [...entities, entity]);
  }, [updateProfileEntities]);

  const addEntities = useCallback((entities: CADEntity[]) => {
    updateProfileEntities((prev) => [...prev, ...entities]);
  }, [updateProfileEntities]);

  const updateEntity = useCallback((id: string, updates: Partial<CADEntity>) => {
    updateProfileEntities((entities) =>
      entities.map((e) => (e.id === id ? { ...e, ...updates } : e))
    );
  }, [updateProfileEntities]);

  const deleteEntity = useCallback((id: string) => {
    updateProfileEntities((entities) => entities.filter((e) => e.id !== id));
    setState((prev) => ({ ...prev, selectedIds: prev.selectedIds.filter((sid) => sid !== id) }));
  }, [updateProfileEntities, setState]);

  const deleteSelected = useCallback(() => {
    const ids = new Set(stateRef.current.selectedIds);
    updateProfileEntities((entities) => entities.filter((e) => !ids.has(e.id)));
    setState((prev) => ({ ...prev, selectedIds: [] }));
  }, [updateProfileEntities, setState]);

  const duplicateSelected = useCallback(() => {
    const ids = new Set(stateRef.current.selectedIds);
    updateProfileEntities((entities) => {
      const newEntities: CADEntity[] = [];
      const selected = entities.filter((e) => ids.has(e.id));
      for (const entity of selected) {
        const cloned = cloneEntity(entity);
        cloned.id = generateId();
        newEntities.push(cloned);
      }
      return [...entities, ...newEntities];
    });
  }, [updateProfileEntities]);

  const getEntity = useCallback((id: string) => {
    const profile = stateRef.current.activeProfile === 'xy'
      ? stateRef.current.leftProfile
      : stateRef.current.rightProfile;
    return profile.entities.find((e) => e.id === id);
  }, []);

  const setSelectedIds = useCallback((ids: string[]) => {
    setState((prev) => ({ ...prev, selectedIds: ids }));
  }, [setState]);

  const addToSelection = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      selectedIds: prev.selectedIds.includes(id) ? prev.selectedIds : [...prev.selectedIds, id],
    }));
  }, [setState]);

  const clearSelection = useCallback(() => {
    setState((prev) => ({ ...prev, selectedIds: [] }));
  }, [setState]);

  const selectAll = useCallback(() => {
    const profile = stateRef.current.activeProfile === 'xy'
      ? stateRef.current.leftProfile
      : stateRef.current.rightProfile;
    const visibleEntityIds = profile.entities
      .filter((e) => {
        const layer = profile.layers.find((l) => l.id === e.layerId);
        return layer?.visible !== false && layer?.locked !== true;
      })
      .map((e) => e.id);
    setState((prev) => ({ ...prev, selectedIds: visibleEntityIds }));
  }, [setState]);

  const setActiveTool = useCallback((tool: DrawingTool) => {
    setState((prev) => ({ ...prev, activeTool: tool, selectedIds: tool === 'select' ? prev.selectedIds : [] }));
  }, [setState]);

  const setSnapMode = useCallback((mode: SnapMode) => {
    setState((prev) => ({ ...prev, snapMode: mode }));
  }, [setState]);

  const setViewport = useCallback((viewport: Partial<CADProfile['viewport']>) => {
    setState((prev) => {
      const isXY = prev.activeProfile === 'xy';
      if (isXY) {
        return {
          ...prev,
          leftProfile: { ...prev.leftProfile, viewport: { ...prev.leftProfile.viewport, ...viewport } },
        };
      } else {
        return {
          ...prev,
          rightProfile: { ...prev.rightProfile, viewport: { ...prev.rightProfile.viewport, ...viewport } },
        };
      }
    });
  }, [setState]);

  const zoomIn = useCallback(() => {
    setViewport({ zoom: Math.min(100, stateRef.current.activeProfile === 'xy' ? stateRef.current.leftProfile.viewport.zoom * 1.2 : stateRef.current.rightProfile.viewport.zoom * 1.2) });
  }, [setViewport]);

  const zoomOut = useCallback(() => {
    setViewport({ zoom: Math.max(0.01, stateRef.current.activeProfile === 'xy' ? stateRef.current.leftProfile.viewport.zoom / 1.2 : stateRef.current.rightProfile.viewport.zoom / 1.2) });
  }, [setViewport]);

  const zoomToFit = useCallback(() => {
    setViewport({ zoom: 1, offsetX: 0, offsetY: 0 });
  }, [setViewport]);

  // Layers
  const updateProfileLayers = useCallback((updater: (layers: Layer[]) => Layer[]) => {
    setState((prev) => {
      const isXY = prev.activeProfile === 'xy';
      const profile = isXY ? prev.leftProfile : prev.rightProfile;
      const newLayers = updater(profile.layers);
      if (isXY) {
        return { ...prev, leftProfile: { ...prev.leftProfile, layers: newLayers } };
      } else {
        return { ...prev, rightProfile: { ...prev.rightProfile, layers: newLayers } };
      }
    });
  }, [setState]);

  const addLayer = useCallback((layer: Layer) => {
    updateProfileLayers((layers) => [...layers, layer]);
  }, [updateProfileLayers]);

  const updateLayer = useCallback((id: string, updates: Partial<Layer>) => {
    updateProfileLayers((layers) => layers.map((l) => (l.id === id ? { ...l, ...updates } : l)));
  }, [updateProfileLayers]);

  const deleteLayer = useCallback((id: string) => {
    if (id === 'layer_default') return;
    updateProfileLayers((layers) => layers.filter((l) => l.id !== id));
  }, [updateProfileLayers]);

  const toggleLayerVisibility = useCallback((id: string) => {
    updateProfileLayers((layers) =>
      layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l))
    );
  }, [updateProfileLayers]);

  const toggleLayerLock = useCallback((id: string) => {
    updateProfileLayers((layers) =>
      layers.map((l) => (l.id === id ? { ...l, locked: !l.locked } : l))
    );
  }, [updateProfileLayers]);

  // Settings
  const setMachineSettings = useCallback((settings: Partial<MachineSettings>) => {
    setState((prev) => ({ ...prev, machineSettings: { ...prev.machineSettings, ...settings } }));
  }, [setState]);

  const setGCodeSettings = useCallback((settings: Partial<GCodeSettings>) => {
    setState((prev) => ({ ...prev, gcodeSettings: { ...prev.gcodeSettings, ...settings } }));
  }, [setState]);

  // Grid
  const setShowGrid = useCallback((show: boolean) => {
    setState((prev) => ({ ...prev, showGrid: show }));
  }, [setState]);

  const setGridSize = useCallback((size: number) => {
    setState((prev) => ({ ...prev, gridSize: size }));
  }, [setState]);

  const setSnapToGrid = useCallback((snap: boolean) => {
    setState((prev) => ({ ...prev, snapToGrid: snap }));
  }, [setState]);

  // File
  const clearAll = useCallback(() => {
    setState({
      ...INITIAL_STATE,
      leftProfile: { ...createDefaultProfile('xy') },
      rightProfile: { ...createDefaultProfile('uv') },
      machineSettings: { ...DEFAULT_MACHINE_SETTINGS },
      gcodeSettings: { ...DEFAULT_GCODE_SETTINGS },
    });
  }, [setState]);

  const loadProfile = useCallback((profile: ProfileType, entities: CADEntity[]) => {
    setState((prev) => {
      if (profile === 'xy') {
        return { ...prev, leftProfile: { ...prev.leftProfile, entities } };
      } else {
        return { ...prev, rightProfile: { ...prev.rightProfile, entities } };
      }
    });
  }, [setState]);

  const moveSelectedEntities = useCallback((dx: number, dy: number) => {
    const ids = new Set(stateRef.current.selectedIds);
    updateProfileEntities((entities) =>
      entities.map((e) => {
        if (!ids.has(e.id)) return e;
        return moveEntity(e, dx, dy);
      })
    );
  }, [updateProfileEntities]);

  const rotateSelectedEntities = useCallback((angle: number, center: Point2D) => {
    const ids = new Set(stateRef.current.selectedIds);
    updateProfileEntities((entities) =>
      entities.map((e) => {
        if (!ids.has(e.id)) return e;
        return rotateEntity(e, angle, center);
      })
    );
  }, [updateProfileEntities]);

  return {
    state,
    stateRef,
    setActiveProfile,
    getActiveProfile,
    addEntity,
    addEntities,
    updateEntity,
    deleteEntity,
    deleteSelected,
    duplicateSelected,
    getEntity,
    setSelectedIds,
    addToSelection,
    clearSelection,
    selectAll,
    setActiveTool,
    setSnapMode,
    setViewport,
    zoomIn,
    zoomOut,
    zoomToFit,
    addLayer,
    updateLayer,
    deleteLayer,
    toggleLayerVisibility,
    toggleLayerLock,
    setMachineSettings,
    setGCodeSettings,
    setShowGrid,
    setGridSize,
    setSnapToGrid,
    clearAll,
    loadProfile,
    moveSelectedEntities,
    rotateSelectedEntities,
  };
}

function moveEntity(entity: CADEntity, dx: number, dy: number): CADEntity {
  switch (entity.type) {
    case 'line':
      return { ...entity, start: { x: entity.start.x + dx, y: entity.start.y + dy }, end: { x: entity.end.x + dx, y: entity.end.y + dy } };
    case 'polyline':
      return { ...entity, points: entity.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
    case 'arc':
    case 'circle':
      return { ...entity, center: { x: entity.center.x + dx, y: entity.center.y + dy } };
    case 'rectangle':
      return { ...entity, start: { x: entity.start.x + dx, y: entity.start.y + dy }, end: { x: entity.end.x + dx, y: entity.end.y + dy } };
    case 'ellipse':
      return { ...entity, center: { x: entity.center.x + dx, y: entity.center.y + dy } };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
    case 'text':
      return { ...entity, position: { x: entity.position.x + dx, y: entity.position.y + dy } };
    default:
      return entity;
  }
}

function rotateEntity(entity: CADEntity, angle: number, center: Point2D): CADEntity {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotatePoint = (p: Point2D): Point2D => {
    const dx = p.x - center.x;
    const dy = p.y - center.y;
    return { x: center.x + dx * cos - dy * sin, y: center.y + dx * sin + dy * cos };
  };
  switch (entity.type) {
    case 'line':
      return { ...entity, start: rotatePoint(entity.start), end: rotatePoint(entity.end) };
    case 'polyline':
      return { ...entity, points: entity.points.map(rotatePoint) };
    case 'arc':
    case 'circle':
      return { ...entity, center: rotatePoint(entity.center), startAngle: entity.startAngle + angle, endAngle: entity.endAngle + angle };
    case 'rectangle':
      return { ...entity, start: rotatePoint(entity.start), end: rotatePoint(entity.end) };
    case 'ellipse':
      return { ...entity, center: rotatePoint(entity.center), rotation: entity.rotation + angle };
    case 'spline':
      return { ...entity, controlPoints: entity.controlPoints.map(rotatePoint) };
    case 'text':
      return { ...entity, position: rotatePoint(entity.position), rotation: entity.rotation + angle };
    default:
      return entity;
  }
}
