"use client";

import { useState, useEffect, useCallback } from "react";
import {
  AudioVisualizer,
  AudioSourceSelector,
  AudioControlsPanel,
  type VisualizationMode,
  type ColorScheme,
} from "@/components";

/**
 * Visualization modes for cycling through with keyboard shortcut
 */
const VISUALIZATION_MODES: VisualizationMode[] = ["waveform", "bars", "circular"];

/**
 * Color schemes for cycling through with keyboard shortcut
 */
const COLOR_SCHEMES: ColorScheme[] = ["spectrum", "teal", "pink", "rainbow"];

/**
 * Audio Viz Page Header
 *
 * Stacked "AUDIO VIZ" header with multiple colored layers
 */
function AudioVizHeader() {
  return (
    <section className="mt-8 mb-8 relative overflow-hidden">
      <div className="flex flex-col">
        {/* Stacked text layers - scale up on larger screens */}
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-teal opacity-30 select-none">
          AUDIO VIZ
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-pink opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          AUDIO VIZ
        </span>
        <h1 className="text-4xl md:text-6xl lg:text-7xl stack-text text-foreground -mt-3 md:-mt-5 lg:-mt-6 relative z-10">
          AUDIO VIZ
        </h1>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-accent-blue opacity-50 select-none -mt-3 md:-mt-5 lg:-mt-6">
          AUDIO VIZ
        </span>
        <span className="text-3xl md:text-5xl lg:text-6xl stack-text text-surface opacity-30 select-none -mt-3 md:-mt-5 lg:-mt-6">
          AUDIO VIZ
        </span>
      </div>
      <p className="mt-6 text-sm md:text-base text-muted font-medium tracking-tight max-w-[300px] md:max-w-md">
        Real-time audio analysis and visualization using the Web Audio API.
      </p>
    </section>
  );
}

/**
 * Audio Visualizer Experiment Page
 *
 * Interactive audio visualization experiment featuring real-time
 * frequency analysis and dynamic visual representations
 */
export default function AudioVizPage() {
  // Visualization parameters
  const [visualizationMode, setVisualizationMode] = useState<VisualizationMode>("bars");
  const [colorScheme, setColorScheme] = useState<ColorScheme>("spectrum");
  const [sensitivity, setSensitivity] = useState(1);
  const [smoothing, setSmoothing] = useState(0.8);

  // Audio source state
  const [audioSource, setAudioSource] = useState<File | "microphone" | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMicActive, setIsMicActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Determine current source type for controls panel
  const sourceType: "microphone" | "file" | null = isMicActive
    ? "microphone"
    : fileName
    ? "file"
    : null;

  /**
   * Handle microphone selection
   */
  const handleMicrophoneSelect = useCallback(() => {
    // Clear any previous error
    setError(null);

    // If mic is already active, toggle it off
    if (isMicActive) {
      setAudioSource(null);
      setIsMicActive(false);
      setIsPlaying(false);
      return;
    }

    // Activate microphone
    setAudioSource("microphone");
    setIsMicActive(true);
    setFileName(null);
    setIsPlaying(true); // Mic is always "playing" when active
  }, [isMicActive]);

  /**
   * Handle file selection
   */
  const handleFileSelect = useCallback((file: File) => {
    // Clear any previous error
    setError(null);

    setAudioSource(file);
    setFileName(file.name);
    setIsMicActive(false);
    setIsPlaying(true); // Auto-play on file select
  }, []);

  /**
   * Handle play/pause toggle for file playback
   */
  const handlePlayPause = useCallback(() => {
    if (sourceType === "file") {
      setIsPlaying((prev) => !prev);
    }
  }, [sourceType]);

  /**
   * Handle errors from AudioVisualizer
   */
  const handleError = useCallback((errorMessage: string) => {
    setError(errorMessage);
    // Reset states on error
    setAudioSource(null);
    setIsMicActive(false);
    setIsPlaying(false);
  }, []);

  /**
   * Cycle through visualization modes
   */
  const cycleVisualizationMode = useCallback(() => {
    setVisualizationMode((prev) => {
      const currentIndex = VISUALIZATION_MODES.indexOf(prev);
      const nextIndex = (currentIndex + 1) % VISUALIZATION_MODES.length;
      return VISUALIZATION_MODES[nextIndex];
    });
  }, []);

  /**
   * Cycle through color schemes
   */
  const cycleColorScheme = useCallback(() => {
    setColorScheme((prev) => {
      const currentIndex = COLOR_SCHEMES.indexOf(prev);
      const nextIndex = (currentIndex + 1) % COLOR_SCHEMES.length;
      return COLOR_SCHEMES[nextIndex];
    });
  }, []);

  /**
   * Handle keyboard shortcuts
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      switch (e.code) {
        case "Space":
          // Play/pause for file mode only
          if (sourceType === "file") {
            e.preventDefault();
            handlePlayPause();
          }
          break;
        case "KeyM":
          handleMicrophoneSelect();
          break;
        case "KeyV":
          cycleVisualizationMode();
          break;
        case "KeyC":
          cycleColorScheme();
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sourceType, handlePlayPause, handleMicrophoneSelect, cycleVisualizationMode, cycleColorScheme]);

  /**
   * Cleanup on unmount
   */
  useEffect(() => {
    return () => {
      // Setting audioSource to null will trigger cleanup in AudioVisualizer
      setAudioSource(null);
      setIsMicActive(false);
      setIsPlaying(false);
    };
  }, []);

  return (
    <div className="max-w-md md:max-w-3xl lg:max-w-6xl mx-auto px-6 pb-24">
      {/* Stacked header */}
      <AudioVizHeader />

      {/* Audio source selector - above canvas */}
      <div className="mb-4">
        <AudioSourceSelector
          sourceType={sourceType}
          onMicrophoneSelect={handleMicrophoneSelect}
          onFileSelect={handleFileSelect}
          fileName={fileName}
          isMicActive={isMicActive}
          error={error}
        />
      </div>

      {/* Canvas container */}
      <section className="relative">
        <div
          id="visualizer-container"
          className="w-full aspect-[4/3] md:aspect-[16/9] bg-black rounded-lg border border-border overflow-hidden"
        >
          <AudioVisualizer
            visualizationMode={visualizationMode}
            colorScheme={colorScheme}
            sensitivity={sensitivity}
            smoothing={smoothing}
            audioSource={audioSource}
            isPlaying={isPlaying}
            onError={handleError}
          />
        </div>

        {/* Controls panel - positioned over canvas */}
        <AudioControlsPanel
          visualizationMode={visualizationMode}
          setVisualizationMode={setVisualizationMode}
          colorScheme={colorScheme}
          setColorScheme={setColorScheme}
          sensitivity={sensitivity}
          setSensitivity={setSensitivity}
          smoothing={smoothing}
          setSmoothing={setSmoothing}
          isPlaying={isPlaying}
          onPlayPause={handlePlayPause}
          sourceType={sourceType}
        />

        {/* Keyboard shortcuts hint */}
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              M
            </kbd>{" "}
            Toggle mic
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              Space
            </kbd>{" "}
            Play/pause
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              V
            </kbd>{" "}
            Cycle viz
          </span>
          <span>
            <kbd className="px-1.5 py-0.5 bg-surface border border-border rounded text-foreground font-mono">
              C
            </kbd>{" "}
            Cycle colors
          </span>
        </div>
      </section>

      {/* Description section */}
      <section className="mt-12 pt-8 border-t border-border">
        <p className="text-xs text-muted font-medium uppercase tracking-widest mb-2">
          About This Experiment
        </p>
        <p className="text-sm text-muted font-medium max-w-prose">
          This audio visualizer uses the Web Audio API to analyze audio input in
          real-time, extracting frequency data and transforming it into dynamic
          visual representations. Connect your microphone or play audio to see
          sound transformed into mesmerizing patterns.
        </p>
      </section>
    </div>
  );
}
