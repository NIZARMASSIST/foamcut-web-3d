'use client';

import React, { useState, useCallback, useRef } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Point2D, ProfileType, CADEntity } from '@/components/foamcut/CADTypes';
import { useCADState } from '@/components/foamcut/useCADState';
import CADCanvas from '@/components/foamcut/CADCanvas';
import ToolBar from '@/components/foamcut/ToolBar';
import ToolPanel from '@/components/foamcut/ToolPanel';
import PropertiesPanel from '@/components/foamcut/PropertiesPanel';
import StatusBar from '@/components/foamcut/StatusBar';
import GCodeGenerator from '@/components/foamcut/GCodeGenerator';
import Preview3D from '@/components/foamcut/Preview3D';
import MachineSettingsTab from '@/components/foamcut/MachineSettings';
import { parseDXF, exportToDXF } from '@/components/foamcut/DXFParser';

type AppTab = 'cad' | 'gcode' | 'preview' | 'settings';

export default function HomePage() {
  const cad = useCADState();
  const [activeTab, setActiveTab] = useState<AppTab>('cad');
  const [mouseWorld, setMouseWorld] = useState<Point2D | null>(null);
  const [snapResult, setSnapResult] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const profile = cad.getActiveProfile();

  // Mouse move handler
  const handleCanvasMouseMove = useCallback((world: Point2D | null, snap: string | null) => {
    setMouseWorld(world);
    setSnapResult(snap);
  }, []);

  // Entity selection handler
  const handleSelectEntity = useCallback((id: string | null, additive: boolean) => {
    if (id === null) {
      cad.clearSelection();
    } else if (additive) {
      if (cad.state.selectedIds.includes(id)) {
        cad.setSelectedIds(cad.state.selectedIds.filter(sid => sid !== id));
      } else {
        cad.addToSelection(id);
      }
    } else {
      cad.setSelectedIds([id]);
    }
  }, [cad]);

  // Set entity layer handler
  const handleSetEntityLayer = useCallback((entityId: string, layerId: string) => {
    cad.updateEntity(entityId, { layerId });
  }, [cad]);

  // File operations
  const handleNew = useCallback(() => {
    cad.clearAll();
  }, [cad]);

  const handleOpen = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const importDXFContent = useCallback((content: string) => {
    try {
      const { entities, layers: importedLayers } = parseDXF(content);
      if (importedLayers.length > 0) {
        // Add new layers that don't exist yet
        const existingIds = new Set(cad.state.leftProfile.layers.map(l => l.id));
        for (const layer of importedLayers) {
          if (!existingIds.has(layer.id)) {
            cad.addLayer(layer);
            existingIds.add(layer.id);
          }
        }
      }
      if (entities.length > 0) {
        cad.addEntities(entities);
      }
    } catch (err) {
      console.error('DXF import error:', err);
    }
  }, [cad]);

  const handleFileImport = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (file.name.toLowerCase().endsWith('.json')) {
        try {
          const data = JSON.parse(content);
          if (data.left) {
            for (const layer of data.left.layers || []) {
              cad.addLayer(layer);
            }
            cad.loadProfile('xy', data.left.entities || []);
          }
          if (data.right) {
            cad.loadProfile('uv', data.right.entities || []);
          }
        } catch (err) {
          console.error('JSON import error:', err);
        }
      } else {
        importDXFContent(content);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }, [cad, importDXFContent]);

  const handleSave = useCallback(() => {
    // Save as JSON to local storage
    const data = {
      left: cad.state.leftProfile,
      right: cad.state.rightProfile,
      machineSettings: cad.state.machineSettings,
      gcodeSettings: cad.state.gcodeSettings,
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'foamcut_project.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [cad]);

  const handleExportDXF = useCallback(() => {
    const dxfContent = exportToDXF(profile.entities);
    const blob = new Blob([dxfContent], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cad.state.activeProfile}_profile.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  }, [profile.entities, cad.state.activeProfile]);

  const handleImportDXF = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.dxf';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (evt) => {
        const content = evt.target?.result as string;
        importDXFContent(content);
      };
      reader.readAsText(file);
    };
    input.click();
  }, [importDXFContent]);

  const handleSwitchProfile = useCallback((p: ProfileType) => {
    cad.setActiveProfile(p);
  }, [cad]);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#1e1e1e]">
      {/* Top Navigation Tabs */}
      <div className="flex items-center bg-[#1a1a1a] border-b border-[#3d3d3d] px-2" style={{ minHeight: '36px' }}>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as AppTab)}>
          <TabsList className="bg-transparent border-none h-8 p-0 gap-0">
            <TabsTrigger
              value="cad"
              className="data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-amber-400 data-[state=active]:shadow-none text-gray-500 hover:text-gray-300 rounded-none px-4 h-8 text-xs border-b-2 border-transparent data-[state=active]:border-amber-500 transition-all"
            >
              📐 التصميم CAD
            </TabsTrigger>
            <TabsTrigger
              value="gcode"
              className="data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-amber-400 data-[state=active]:shadow-none text-gray-500 hover:text-gray-300 rounded-none px-4 h-8 text-xs border-b-2 border-transparent data-[state=active]:border-amber-500 transition-all"
            >
              🔧 G-Code
            </TabsTrigger>
            <TabsTrigger
              value="preview"
              className="data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-amber-400 data-[state=active]:shadow-none text-gray-500 hover:text-gray-300 rounded-none px-4 h-8 text-xs border-b-2 border-transparent data-[state=active]:border-amber-500 transition-all"
            >
              🧊 معاينة ثلاثية الأبعاد
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="data-[state=active]:bg-[#2d2d2d] data-[state=active]:text-amber-400 data-[state=active]:shadow-none text-gray-500 hover:text-gray-300 rounded-none px-4 h-8 text-xs border-b-2 border-transparent data-[state=active]:border-amber-500 transition-all"
            >
              ⚙️ إعدادات الآلة
            </TabsTrigger>
          </TabsList>
        </Tabs>

        {/* Quick profile indicator in tab bar */}
        <div className="flex items-center gap-2 mr-auto">
          <span className="text-[10px] text-gray-600">
            {cad.state.activeProfile === 'xy' ? 'XY' : 'UV'}
          </span>
        </div>
      </div>

      {/* Main Content */}
      {activeTab === 'cad' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Toolbar */}
          <ToolBar
            activeProfile={cad.state.activeProfile}
            onNew={handleNew}
            onOpen={handleOpen}
            onSave={handleSave}
            onExportDXF={handleExportDXF}
            onImportDXF={handleImportDXF}
            onZoomIn={cad.zoomIn}
            onZoomOut={cad.zoomOut}
            onZoomToFit={cad.zoomToFit}
            onDelete={cad.deleteSelected}
            onDuplicate={cad.duplicateSelected}
            onSelectAll={cad.selectAll}
            onSwitchProfile={handleSwitchProfile}
          />

          {/* Main workspace */}
          <div className="flex-1 flex overflow-hidden">
            {/* Left Tool Panel */}
            <ToolPanel
              activeTool={cad.state.activeTool}
              snapMode={cad.state.snapMode}
              showGrid={cad.state.showGrid}
              snapToGrid={cad.state.snapToGrid}
              onToolChange={cad.setActiveTool}
              onSnapChange={cad.setSnapMode}
              onToggleGrid={() => cad.setShowGrid(!cad.state.showGrid)}
              onToggleSnap={() => cad.setSnapToGrid(!cad.state.snapToGrid)}
            />

            {/* Canvas */}
            <CADCanvas
              profile={profile}
              entities={profile.entities}
              layers={profile.layers}
              selectedIds={cad.state.selectedIds}
              activeTool={cad.state.activeTool}
              snapMode={cad.state.snapMode}
              showGrid={cad.state.showGrid}
              gridSize={cad.state.gridSize}
              snapToGrid={cad.state.snapToGrid}
              onMouseMove={handleCanvasMouseMove}
              onAddEntity={cad.addEntity}
              onSelectEntity={handleSelectEntity}
              onSetViewport={cad.setViewport}
            />

            {/* Right Properties Panel */}
            <PropertiesPanel
              layers={profile.layers}
              entities={profile.entities}
              selectedIds={cad.state.selectedIds}
              onAddLayer={cad.addLayer}
              onUpdateLayer={cad.updateLayer}
              onDeleteLayer={cad.deleteLayer}
              onToggleLayerVisibility={cad.toggleLayerVisibility}
              onToggleLayerLock={cad.toggleLayerLock}
              onSetEntityLayer={handleSetEntityLayer}
            />
          </div>

          {/* Status Bar */}
          <StatusBar
            state={cad.state}
            mouseWorld={mouseWorld}
            snapResult={snapResult}
          />
        </div>
      )}

      {activeTab === 'gcode' && (
        <div className="flex-1 overflow-hidden">
          <GCodeGenerator
            leftEntities={cad.state.leftProfile.entities}
            rightEntities={cad.state.rightProfile.entities}
            machineSettings={cad.state.machineSettings}
            gcodeSettings={cad.state.gcodeSettings}
          />
        </div>
      )}

      {activeTab === 'preview' && (
        <div className="flex-1 overflow-hidden">
          <Preview3D
            leftEntities={cad.state.leftProfile.entities}
            rightEntities={cad.state.rightProfile.entities}
            machineSettings={cad.state.machineSettings}
          />
        </div>
      )}

      {activeTab === 'settings' && (
        <div className="flex-1 overflow-hidden">
          <MachineSettingsTab
            machineSettings={cad.state.machineSettings}
            gcodeSettings={cad.state.gcodeSettings}
            onMachineSettingsChange={cad.setMachineSettings}
            onGCodeSettingsChange={cad.setGCodeSettings}
          />
        </div>
      )}

      {/* Hidden file input for DXF import */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".dxf,.json"
        className="hidden"
        onChange={handleFileImport}
      />
    </div>
  );
}
