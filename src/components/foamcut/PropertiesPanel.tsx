'use client';

import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Unlock, Plus, Trash2 } from 'lucide-react';
import { Layer, CADEntity } from './CADTypes';
import { generateId } from '@/lib/cad-utils';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

interface PropertiesPanelProps {
  layers: Layer[];
  entities: CADEntity[];
  selectedIds: string[];
  onAddLayer: (layer: Layer) => void;
  onUpdateLayer: (id: string, updates: Partial<Layer>) => void;
  onDeleteLayer: (id: string) => void;
  onToggleLayerVisibility: (id: string) => void;
  onToggleLayerLock: (id: string) => void;
  onSetEntityLayer: (entityId: string, layerId: string) => void;
}

const PRESET_COLORS = [
  '#ffffff', '#f59e0b', '#22c55e', '#3b82f6', '#ef4444',
  '#a855f7', '#ec4899', '#14b8a6', '#f97316', '#6366f1',
  '#84cc16', '#06b6d4', '#888888', '#cccccc', '#ff6b6b',
];

export default function PropertiesPanel({
  layers, entities, selectedIds,
  onAddLayer, onUpdateLayer, onDeleteLayer,
  onToggleLayerVisibility, onToggleLayerLock, onSetEntityLayer,
}: PropertiesPanelProps) {
  const [activeTab, setActiveTab] = useState<'layers' | 'properties'>('layers');
  const [newLayerName, setNewLayerName] = useState('');

  const selectedEntities = entities.filter(e => selectedIds.includes(e.id));

  const handleAddLayer = () => {
    if (!newLayerName.trim()) return;
    onAddLayer({
      id: generateId(),
      name: newLayerName.trim(),
      color: PRESET_COLORS[Math.floor(Math.random() * PRESET_COLORS.length)],
      visible: true,
      locked: false,
      lineWidth: 1,
      lineType: 'solid',
    });
    setNewLayerName('');
  };

  return (
    <div className="w-56 bg-[#252525] border-r border-[#3d3d3d] flex flex-col overflow-hidden" dir="rtl">
      {/* Tab Header */}
      <div className="flex border-b border-[#3d3d3d]">
        <button
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            activeTab === 'layers'
              ? 'text-amber-400 border-b-2 border-amber-500 bg-[#2a2a2a]'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          الطبقات
        </button>
        <button
          onClick={() => setActiveTab('properties')}
          className={`flex-1 py-2 text-xs font-medium transition-colors ${
            activeTab === 'properties'
              ? 'text-amber-400 border-b-2 border-amber-500 bg-[#2a2a2a]'
              : 'text-gray-500 hover:text-gray-300'
          }`}
        >
          الخصائص
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {activeTab === 'layers' ? (
          <div className="flex flex-col gap-1.5">
            {/* Add Layer */}
            <div className="flex gap-1 mb-2">
              <Input
                value={newLayerName}
                onChange={(e) => setNewLayerName(e.target.value)}
                placeholder="اسم الطبقة"
                className="h-7 text-xs bg-[#1e1e1e] border-[#3d3d3d] text-gray-300"
                onKeyDown={(e) => e.key === 'Enter' && handleAddLayer()}
              />
              <Button
                onClick={handleAddLayer}
                size="sm"
                className="h-7 w-7 p-0 bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border border-amber-500/30"
              >
                <Plus size={14} />
              </Button>
            </div>

            {/* Layer List */}
            {layers.map((layer) => {
              const entityCount = entities.filter(e => e.layerId === layer.id).length;
              return (
                <div
                  key={layer.id}
                  className="group flex items-center gap-2 p-1.5 rounded hover:bg-[#333] transition-colors"
                >
                  <div
                    className="w-3 h-3 rounded-sm flex-shrink-0 cursor-pointer border border-[#555]"
                    style={{ backgroundColor: layer.color }}
                    title="لون الطبقة"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-gray-300 truncate">{layer.name}</div>
                    <div className="text-[10px] text-gray-600">{entityCount} عنصر</div>
                  </div>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => onToggleLayerVisibility(layer.id)}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-[#444] text-gray-500"
                      title={layer.visible ? 'إخفاء' : 'إظهار'}
                    >
                      {layer.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                    </button>
                    <button
                      onClick={() => onToggleLayerLock(layer.id)}
                      className={`w-5 h-5 flex items-center justify-center rounded hover:bg-[#444] ${layer.locked ? 'text-red-400' : 'text-gray-500'}`}
                      title={layer.locked ? 'فتح القفل' : 'قفل'}
                    >
                      {layer.locked ? <Lock size={12} /> : <Unlock size={12} />}
                    </button>
                    {layer.id !== 'layer_default' && (
                      <button
                        onClick={() => onDeleteLayer(layer.id)}
                        className="w-5 h-5 flex items-center justify-center rounded hover:bg-red-500/20 text-gray-500 hover:text-red-400"
                        title="حذف"
                      >
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {selectedEntities.length === 0 ? (
              <div className="text-xs text-gray-500 text-center py-8">
                لم يتم تحديد أي عنصر
              </div>
            ) : (
              selectedEntities.map((entity) => (
                <div key={entity.id} className="bg-[#1e1e1e] rounded p-2 border border-[#3d3d3d]">
                  <div className="text-xs text-amber-400 mb-2 font-medium">
                    {getEntityTypeName(entity.type)}
                  </div>
                  <div className="text-[10px] text-gray-500 mb-2 font-mono">
                    ID: {entity.id.slice(0, 12)}...
                  </div>
                  <div className="text-[10px] text-gray-400 mb-2">
                    {getEntityDetails(entity)}
                  </div>
                  <Separator className="my-2 bg-[#3d3d3d]" />
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] text-gray-500">الطبقة:</span>
                    <select
                      value={entity.layerId}
                      onChange={(e) => onSetEntityLayer(entity.id, e.target.value)}
                      className="text-[10px] bg-[#2d2d2d] border border-[#3d3d3d] rounded px-1 py-0.5 text-gray-300 w-full"
                    >
                      {layers.map((l) => (
                        <option key={l.id} value={l.id}>{l.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))
            )}

            {selectedEntities.length > 1 && (
              <div className="text-[10px] text-gray-500 text-center bg-[#1e1e1e] rounded p-2 border border-[#3d3d3d]">
                {selectedEntities.length} عنصر محدد
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function getEntityTypeName(type: string): string {
  const names: Record<string, string> = {
    line: 'خط',
    polyline: 'خط متعدد',
    arc: 'قوس',
    circle: 'دائرة',
    rectangle: 'مستطيل',
    ellipse: 'قطع ناقص',
    spline: 'منحنى سبلاين',
    text: 'نص',
  };
  return names[type] || type;
}

function getEntityDetails(entity: CADEntity): string {
  switch (entity.type) {
    case 'line':
      return `(${entity.start.x.toFixed(1)}, ${entity.start.y.toFixed(1)}) → (${entity.end.x.toFixed(1)}, ${entity.end.y.toFixed(1)})`;
    case 'polyline':
      return `${entity.points.length} نقاط ${entity.closed ? '(مغلق)' : '(مفتوح)'}`;
    case 'circle':
      return `مركز: (${entity.center.x.toFixed(1)}, ${entity.center.y.toFixed(1)}) نصف قطر: ${entity.radius.toFixed(1)}`;
    case 'arc':
      return `مركز: (${entity.center.x.toFixed(1)}, ${entity.center.y.toFixed(1)}) نصف قطر: ${entity.radius.toFixed(1)}`;
    case 'rectangle':
      return `(${entity.start.x.toFixed(1)}, ${entity.start.y.toFixed(1)}) → (${entity.end.x.toFixed(1)}, ${entity.end.y.toFixed(1)})`;
    case 'ellipse':
      return `نصف قطر X: ${entity.radiusX.toFixed(1)} Y: ${entity.radiusY.toFixed(1)}`;
    case 'spline':
      return `${entity.controlPoints.length} نقاط تحكم`;
    case 'text':
      return entity.content.slice(0, 30);
    default:
      return '';
  }
}
