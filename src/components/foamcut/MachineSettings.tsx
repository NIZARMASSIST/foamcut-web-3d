'use client';

import React from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { MachineSettings, GCodeSettings } from './CADTypes';
import { Settings } from 'lucide-react';

interface MachineSettingsTabProps {
  machineSettings: MachineSettings;
  gcodeSettings: GCodeSettings;
  onMachineSettingsChange: (settings: Partial<MachineSettings>) => void;
  onGCodeSettingsChange: (settings: Partial<GCodeSettings>) => void;
}

export default function MachineSettingsTab({
  machineSettings, gcodeSettings,
  onMachineSettingsChange, onGCodeSettingsChange,
}: MachineSettingsTabProps) {
  return (
    <div className="h-full overflow-y-auto bg-[#1e1e1e] p-6" dir="rtl">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Settings size={24} className="text-amber-400" />
          <h2 className="text-xl font-bold text-gray-200">إعدادات الآلة</h2>
        </div>

        {/* Machine Dimensions */}
        <SettingsSection title="أبعاد منطقة العمل">
          <div className="grid grid-cols-3 gap-4">
            <NumberInput
              label="العرض (مم)"
              value={machineSettings.workWidth}
              onChange={(v) => onMachineSettingsChange({ workWidth: v })}
              min={100} max={5000}
            />
            <NumberInput
              label="الارتفاع (مم)"
              value={machineSettings.workHeight}
              onChange={(v) => onMachineSettingsChange({ workHeight: v })}
              min={100} max={3000}
            />
            <NumberInput
              label="العمق (مم)"
              value={machineSettings.workDepth}
              onChange={(v) => onMachineSettingsChange({ workDepth: v })}
              min={100} max={3000}
            />
          </div>
        </SettingsSection>

        {/* Feed Rates */}
        <SettingsSection title="سرعات الحركة">
          <div className="grid grid-cols-3 gap-4">
            <NumberInput
              label="السرعة القصوى (مم/د)"
              value={machineSettings.maxFeedRate}
              onChange={(v) => onMachineSettingsChange({ maxFeedRate: v })}
              min={100} max={20000}
            />
            <NumberInput
              label="السرعة الافتراضية (مم/د)"
              value={machineSettings.defaultFeedRate}
              onChange={(v) => onMachineSettingsChange({ defaultFeedRate: v })}
              min={100} max={10000}
            />
            <NumberInput
              label="سرعة الانتقال السريع (مم/د)"
              value={machineSettings.rapidFeedRate}
              onChange={(v) => onMachineSettingsChange({ rapidFeedRate: v })}
              min={100} max={20000}
            />
          </div>
        </SettingsSection>

        {/* Wire & Motion */}
        <SettingsSection title="السخان والحركة">
          <div className="grid grid-cols-2 gap-4">
            <NumberInput
              label="حرارة السلك (٠-٢٥٥)"
              value={machineSettings.wireHeat}
              onChange={(v) => onMachineSettingsChange({ wireHeat: v })}
              min={0} max={255}
            />
            <NumberInput
              label="التسارع (مم/ث²)"
              value={machineSettings.acceleration}
              onChange={(v) => onMachineSettingsChange({ acceleration: v })}
              min={50} max={5000}
            />
          </div>
          {/* Wire heat visual indicator */}
          <div className="mt-3">
            <div className="h-2 bg-[#2d2d2d] rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${(machineSettings.wireHeat / 255) * 100}%`,
                  background: `linear-gradient(to left, #ef4444, #f59e0b, #22c55e)`,
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-gray-600 mt-1">
              <span>بارد</span>
              <span>متوسط</span>
              <span>ساخن</span>
            </div>
          </div>
        </SettingsSection>

        {/* Steps per mm */}
        <SettingsSection title="خطوات لكل مليمتر">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-3">
              <span className="text-xs text-gray-400 block">محور X / U</span>
              <NumberInput
                label="خطوات X (خطوة/مم)"
                value={machineSettings.stepsPerMmX}
                onChange={(v) => onMachineSettingsChange({ stepsPerMmX: v })}
                min={1} max={1000}
              />
              <NumberInput
                label="خطوات U (خطوة/مم)"
                value={machineSettings.stepsPerMmU}
                onChange={(v) => onMachineSettingsChange({ stepsPerMmU: v })}
                min={1} max={1000}
              />
            </div>
            <div className="space-y-3">
              <span className="text-xs text-gray-400 block">محور Y / V</span>
              <NumberInput
                label="خطوات Y (خطوة/مم)"
                value={machineSettings.stepsPerMmY}
                onChange={(v) => onMachineSettingsChange({ stepsPerMmY: v })}
                min={1} max={1000}
              />
              <NumberInput
                label="خطوات V (خطوة/مم)"
                value={machineSettings.stepsPerMmV}
                onChange={(v) => onMachineSettingsChange({ stepsPerMmV: v })}
                min={1} max={1000}
              />
            </div>
          </div>
        </SettingsSection>

        <Separator className="bg-[#3d3d3d]" />

        {/* G-Code Settings */}
        <div className="flex items-center gap-3 mb-6">
          <Settings size={24} className="text-amber-400" />
          <h2 className="text-xl font-bold text-gray-200">إعدادات G-Code</h2>
        </div>

        <SettingsSection title="إعدادات القطع">
          <div className="grid grid-cols-3 gap-4">
            <NumberInput
              label="الارتفاع الآمن (مم)"
              value={gcodeSettings.safeHeight}
              onChange={(v) => onGCodeSettingsChange({ safeHeight: v })}
              min={1} max={500}
            />
            <NumberInput
              label="سرعة الغمر (مم/د)"
              value={gcodeSettings.plungeRate}
              onChange={(v) => onGCodeSettingsChange({ plungeRate: v })}
              min={50} max={5000}
            />
            <NumberInput
              label="سرعة القطع (مم/د)"
              value={gcodeSettings.cutFeedRate}
              onChange={(v) => onGCodeSettingsChange({ cutFeedRate: v })}
              min={100} max={10000}
            />
          </div>
        </SettingsSection>

        <SettingsSection title="إعدادات إضافية">
          <div className="grid grid-cols-3 gap-4">
            <NumberInput
              label="وقت التسخين المسبق (ثانية)"
              value={gcodeSettings.preheatTime}
              onChange={(v) => onGCodeSettingsChange({ preheatTime: v })}
              min={0} max={30}
            />
            <NumberInput
              label="دقة القوس (نقطة/مم)"
              value={gcodeSettings.arcResolution}
              onChange={(v) => onGCodeSettingsChange({ arcResolution: v })}
              min={0.1} max={10} step={0.1}
            />
            <NumberInput
              label="عرض الكيرف (مم)"
              value={gcodeSettings.kerfWidth}
              onChange={(v) => onGCodeSettingsChange({ kerfWidth: v })}
              min={0} max={5} step={0.1}
            />
          </div>

          {/* Toggle options */}
          <div className="flex gap-6 mt-4">
            <ToggleOption
              label="تشغيل السخان"
              checked={gcodeSettings.spindleOn}
              onChange={(checked) => onGCodeSettingsChange({ spindleOn: checked })}
            />
            <ToggleOption
              label="تعويض الكيرف"
              checked={gcodeSettings.enableKerf}
              onChange={(checked) => onGCodeSettingsChange({ enableKerf: checked })}
            />
          </div>
        </SettingsSection>
      </div>
    </div>
  );
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="bg-[#252525] rounded-lg p-4 border border-[#3d3d3d]">
      <h3 className="text-sm font-medium text-amber-400 mb-4">{title}</h3>
      {children}
    </div>
  );
}

function NumberInput({
  label, value, onChange, min = 0, max = 99999, step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-gray-400">{label}</Label>
      <Input
        type="number"
        value={value}
        onChange={(e) => {
          const v = parseFloat(e.target.value);
          if (!isNaN(v)) onChange(Math.max(min, Math.min(max, v)));
        }}
        min={min}
        max={max}
        step={step}
        className="h-9 text-sm bg-[#1e1e1e] border-[#3d3d3d] text-gray-200 focus:border-amber-500/50"
        dir="ltr"
      />
    </div>
  );
}

function ToggleOption({
  label, checked, onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 cursor-pointer">
      <div
        onClick={() => onChange(!checked)}
        className={`w-9 h-5 rounded-full transition-colors relative ${
          checked ? 'bg-amber-500' : 'bg-[#3d3d3d]'
        }`}
      >
        <div
          className={`w-3.5 h-3.5 rounded-full bg-white absolute top-[3px] transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </div>
      <span className="text-sm text-gray-300">{label}</span>
    </label>
  );
}
