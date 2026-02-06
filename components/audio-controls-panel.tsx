"use client";

import { useState } from "react";
import type { VisualizationMode, ColorScheme } from "./audio-visualizer";

// ============================================================================
// Types
// ============================================================================

export interface AudioControlsPanelProps {
  visualizationMode: VisualizationMode;
  setVisualizationMode: (mode: VisualizationMode) => void;
  colorScheme: ColorScheme;
  setColorScheme: (scheme: ColorScheme) => void;
  sensitivity: number;
  setSensitivity: (value: number) => void;
  smoothing: number;
  setSmoothing: (value: number) => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  sourceType: "microphone" | "file" | null;
}

// ============================================================================
// Constants
// ============================================================================

const VISUALIZATION_MODES: { value: VisualizationMode; label: string }[] = [
  { value: "waveform", label: "Wave" },
  { value: "bars", label: "Bars" },
  { value: "circular", label: "Circle" },
];

const COLOR_SCHEMES: { value: ColorScheme; label: string }[] = [
  { value: "spectrum", label: "Spec" },
  { value: "teal", label: "Teal" },
  { value: "pink", label: "Pink" },
  { value: "rainbow", label: "Rain" },
];

// ============================================================================
// Icons
// ============================================================================

/**
 * Waveform visualization icon
 */
function WaveformIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M2 12h2l2-7 3 14 3-14 3 14 2-7h2" />
    </svg>
  );
}

/**
 * Bars visualization icon
 */
function BarsIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="10" width="4" height="10" rx="1" />
      <rect x="10" y="4" width="4" height="16" rx="1" />
      <rect x="17" y="8" width="4" height="12" rx="1" />
    </svg>
  );
}

/**
 * Circular visualization icon
 */
function CircularIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4v4" />
      <path d="M12 16v4" />
      <path d="M4 12h4" />
      <path d="M16 12h4" />
    </svg>
  );
}

/**
 * Play icon
 */
function PlayIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <polygon points="5,3 19,12 5,21" />
    </svg>
  );
}

/**
 * Pause icon
 */
function PauseIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
    >
      <rect x="6" y="4" width="4" height="16" />
      <rect x="14" y="4" width="4" height="16" />
    </svg>
  );
}

/**
 * Settings/Gear icon for toggle button
 */
function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

// ============================================================================
// Slider Component
// ============================================================================

/**
 * Slider component for numeric parameters
 */
function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step,
  displayValue,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  displayValue?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs">
        <span className="text-foreground/80">{label}</span>
        <span className="text-muted font-mono">
          {displayValue ?? value.toFixed(step < 0.01 ? 4 : step < 1 ? 2 : 0)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-border rounded-full appearance-none cursor-pointer
          [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:w-3
          [&::-webkit-slider-thumb]:h-3
          [&::-webkit-slider-thumb]:rounded-full
          [&::-webkit-slider-thumb]:bg-accent-teal
          [&::-webkit-slider-thumb]:cursor-pointer
          [&::-webkit-slider-thumb]:transition-transform
          [&::-webkit-slider-thumb]:hover:scale-110
          [&::-moz-range-thumb]:w-3
          [&::-moz-range-thumb]:h-3
          [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:bg-accent-teal
          [&::-moz-range-thumb]:border-0
          [&::-moz-range-thumb]:cursor-pointer"
      />
    </div>
  );
}

// ============================================================================
// Visualization Mode Icon Map
// ============================================================================

const VISUALIZATION_ICONS: Record<VisualizationMode, React.FC<{ className?: string }>> = {
  waveform: WaveformIcon,
  bars: BarsIcon,
  circular: CircularIcon,
};

// ============================================================================
// Component
// ============================================================================

/**
 * AudioControlsPanel Component
 *
 * A glassmorphism-styled controls panel for adjusting audio visualization parameters.
 * Positioned in the bottom-right corner with collapse/expand functionality.
 */
export function AudioControlsPanel({
  visualizationMode,
  setVisualizationMode,
  colorScheme,
  setColorScheme,
  sensitivity,
  setSensitivity,
  smoothing,
  setSmoothing,
  isPlaying,
  onPlayPause,
  sourceType,
}: AudioControlsPanelProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {/* Toggle Button - Always visible */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="absolute -top-2 -right-2 z-10 p-2 rounded-full
          bg-black/80 backdrop-blur-md border border-border
          text-foreground hover:text-accent-teal
          transition-all duration-300 hover:scale-105
          focus:outline-none focus:ring-2 focus:ring-accent-teal focus:ring-offset-2 focus:ring-offset-black"
        aria-label={isExpanded ? "Collapse controls" : "Expand controls"}
      >
        <SettingsIcon
          className={`w-4 h-4 transition-transform duration-300 ${
            isExpanded ? "rotate-90" : ""
          }`}
        />
      </button>

      {/* Panel */}
      <div
        className={`
          bg-black/60 backdrop-blur-xl border border-border rounded-xl
          shadow-2xl transition-all duration-300 ease-out overflow-hidden
          ${isExpanded ? "w-64 opacity-100" : "w-0 h-0 opacity-0 border-0"}
        `}
      >
        <div className={`p-4 ${isExpanded ? "" : "hidden"}`}>
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-foreground">Controls</h3>
            {/* Play/Pause button - only visible for file source */}
            {sourceType === "file" && (
              <button
                onClick={onPlayPause}
                className="p-1.5 rounded-md bg-surface/50 hover:bg-surface
                  text-muted hover:text-accent-teal transition-colors
                  focus:outline-none focus:ring-2 focus:ring-accent-teal"
                aria-label={isPlaying ? "Pause" : "Play"}
                title={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? (
                  <PauseIcon className="w-4 h-4" />
                ) : (
                  <PlayIcon className="w-4 h-4" />
                )}
              </button>
            )}
          </div>

          {/* Visualization Mode Selector */}
          <div className="mb-4">
            <span className="text-xs text-foreground/80 block mb-2">
              Visualization
            </span>
            <div className="grid grid-cols-3 gap-1">
              {VISUALIZATION_MODES.map(({ value, label }) => {
                const Icon = VISUALIZATION_ICONS[value];
                return (
                  <button
                    key={value}
                    onClick={() => setVisualizationMode(value)}
                    className={`
                      flex flex-col items-center gap-1 px-2 py-2 text-xs rounded-md transition-all
                      focus:outline-none focus:ring-2 focus:ring-accent-teal
                      ${
                        visualizationMode === value
                          ? "bg-accent-teal text-white font-medium"
                          : "bg-surface/50 text-muted hover:bg-surface hover:text-foreground"
                      }
                    `}
                    aria-label={`${label} visualization`}
                    title={label}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color Scheme Selector */}
          <div className="mb-4">
            <span className="text-xs text-foreground/80 block mb-2">
              Color Scheme
            </span>
            <div className="grid grid-cols-4 gap-1">
              {COLOR_SCHEMES.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => setColorScheme(value)}
                  className={`
                    px-2 py-1.5 text-xs rounded-md transition-all
                    focus:outline-none focus:ring-2 focus:ring-accent-teal
                    ${
                      colorScheme === value
                        ? "bg-accent-teal text-white font-medium"
                        : "bg-surface/50 text-muted hover:bg-surface hover:text-foreground"
                    }
                  `}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-4">
            <Slider
              label="Sensitivity"
              value={sensitivity}
              onChange={setSensitivity}
              min={0.5}
              max={2}
              step={0.1}
            />

            <Slider
              label="Smoothing"
              value={smoothing}
              onChange={setSmoothing}
              min={0}
              max={0.95}
              step={0.05}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default AudioControlsPanel;
