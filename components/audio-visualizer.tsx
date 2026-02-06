"use client";

import { useEffect, useRef, useCallback } from "react";
import {
  createAudioContext,
  createAnalyser,
  connectMicrophoneSource,
  connectFileSource,
  type AudioSourceType,
} from "@/lib/audio-utils";

// ============================================================================
// Types
// ============================================================================

export type VisualizationMode = "waveform" | "bars" | "circular";
export type ColorScheme = "spectrum" | "teal" | "pink" | "rainbow";

export interface AudioVisualizerProps {
  /** Visualization style (default: "bars") */
  visualizationMode?: VisualizationMode;
  /** Color scheme for visualization (default: "spectrum") */
  colorScheme?: ColorScheme;
  /** Audio sensitivity multiplier 0.5-2 (default: 1) */
  sensitivity?: number;
  /** Smoothing time constant 0-0.95 (default: 0.8) */
  smoothing?: number;
  /** Audio source: File object, "microphone", or null */
  audioSource: File | "microphone" | null;
  /** Whether audio should be playing */
  isPlaying: boolean;
  /** Error callback */
  onError?: (error: string) => void;
  /** FFT size for frequency analysis (default: 2048, must be power of 2) */
  fftSize?: number;
  /** Show debug overlay with FPS counter (default: false) */
  showDebug?: boolean;
}

// ============================================================================
// Color Types & Utilities
// ============================================================================

interface HSL {
  h: number;
  s: number;
  l: number;
}

/** Accent colors in HSL format */
const ACCENT_COLORS: Record<string, HSL> = {
  teal: { h: 168, s: 80, l: 40 }, // #14b8a6
  pink: { h: 292, s: 84, l: 61 }, // #d946ef
  blue: { h: 187, s: 82, l: 50 }, // #22d3ee
};

/**
 * Convert HSL color to CSS string
 * @param color - HSL color object
 * @param alpha - Optional alpha value (0-1)
 */
function hslToString(color: HSL, alpha?: number): string {
  if (alpha !== undefined) {
    return `hsla(${color.h}, ${color.s}%, ${color.l}%, ${alpha})`;
  }
  return `hsl(${color.h}, ${color.s}%, ${color.l}%)`;
}

/**
 * Get color based on color scheme, position, and amplitude
 * @param scheme - The color scheme to use
 * @param position - Position value 0-1 (frequency bin position or x position)
 * @param amplitude - Amplitude value 0-255
 * @param timeOffset - Time offset for rainbow animation
 */
function getColor(
  scheme: ColorScheme,
  position: number,
  amplitude: number,
  timeOffset: number = 0
): string {
  // Normalize amplitude to 0-1
  const normalizedAmp = amplitude / 255;

  switch (scheme) {
    case "spectrum": {
      // Map position to full hue range (0-360)
      const hue = position * 360;
      // Lightness varies with amplitude (40-70%)
      const lightness = 40 + normalizedAmp * 30;
      return hslToString({ h: hue, s: 80, l: lightness });
    }

    case "teal": {
      // Use teal with lightness varying by amplitude (40-70%)
      const base = ACCENT_COLORS.teal;
      const lightness = 40 + normalizedAmp * 30;
      return hslToString({ h: base.h, s: base.s, l: lightness });
    }

    case "pink": {
      // Use pink with lightness varying by amplitude (50-80%)
      const base = ACCENT_COLORS.pink;
      const lightness = 50 + normalizedAmp * 30;
      return hslToString({ h: base.h, s: base.s, l: lightness });
    }

    case "rainbow": {
      // Animated hue rotation based on time
      const hue = (position * 360 + timeOffset) % 360;
      // Lightness varies with amplitude (45-65%)
      const lightness = 45 + normalizedAmp * 20;
      return hslToString({ h: hue, s: 85, l: lightness });
    }

    default:
      return hslToString(ACCENT_COLORS.teal);
  }
}

/**
 * Apply glow effect for high amplitude values
 * @param ctx - Canvas context
 * @param amplitude - Amplitude value 0-255
 * @param color - Color string for shadow
 */
function applyGlow(
  ctx: CanvasRenderingContext2D,
  amplitude: number,
  color: string
): void {
  if (amplitude > 200) {
    ctx.shadowBlur = (amplitude - 200) * 0.5;
    ctx.shadowColor = color;
  } else {
    ctx.shadowBlur = 0;
  }
}

/**
 * Reset glow effect
 */
function resetGlow(ctx: CanvasRenderingContext2D): void {
  ctx.shadowBlur = 0;
}

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_FFT_SIZE = 2048;
const FPS_UPDATE_INTERVAL = 500; // Update FPS display every 500ms

// ============================================================================
// Component
// ============================================================================

/**
 * AudioVisualizer Component
 *
 * Renders real-time audio visualizations from microphone input or audio files.
 * Uses WebAudio API for frequency and time domain analysis.
 */
export function AudioVisualizer({
  visualizationMode = "bars",
  colorScheme = "spectrum",
  sensitivity = 1,
  smoothing = 0.8,
  audioSource,
  isPlaying,
  onError,
  fftSize = DEFAULT_FFT_SIZE,
  showDebug = false,
}: AudioVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number>(0);
  const sourceNodeRef = useRef<AudioBufferSourceNode | MediaStreamAudioSourceNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const sourceTypeRef = useRef<AudioSourceType>(null);
  const isAnimatingRef = useRef(false);
  const colorTimeRef = useRef<number>(0);

  // Pre-allocated buffers for performance (avoid creating new arrays each frame)
  const frequencyDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const timeDomainDataRef = useRef<Uint8Array<ArrayBuffer> | null>(null);

  // FPS tracking refs
  const frameCountRef = useRef<number>(0);
  const lastFpsUpdateRef = useRef<number>(0);
  const fpsRef = useRef<number>(0);

  // Autoplay handling
  const resumeListenerRef = useRef<(() => void) | null>(null);
  const needsUserInteractionRef = useRef<boolean>(false);

  // Store parameters in ref to avoid dependency issues in animation loop
  const paramsRef = useRef({
    visualizationMode,
    colorScheme,
    sensitivity,
    smoothing,
    showDebug,
  });

  // Update params ref when props change
  useEffect(() => {
    paramsRef.current = {
      visualizationMode,
      colorScheme,
      sensitivity,
      smoothing,
      showDebug,
    };
  }, [visualizationMode, colorScheme, sensitivity, smoothing, showDebug]);

  // Update analyser smoothing when it changes
  useEffect(() => {
    if (analyserRef.current) {
      analyserRef.current.smoothingTimeConstant = Math.max(0, Math.min(0.95, smoothing));
    }
  }, [smoothing]);

  /**
   * Handle canvas resize to fill container
   */
  const handleResize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const parent = canvas.parentElement;
    if (!parent) return;

    const { width, height } = parent.getBoundingClientRect();

    // Set canvas dimensions to match container
    canvas.width = width;
    canvas.height = height;
  }, []);

  // ============================================================================
  // Visualization Rendering Functions
  // ============================================================================

  /**
   * Waveform visualization - oscilloscope-style time-domain wave
   * Draws a smooth line representing the audio waveform with color gradient
   */
  const drawWaveform = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const { sensitivity, colorScheme } = paramsRef.current;
    const timeOffset = colorTimeRef.current;

    // Use pre-allocated buffer for time domain data
    const timeDomainData = timeDomainDataRef.current;
    if (!timeDomainData) return;

    // Fill buffer with current time domain data
    analyser.getByteTimeDomainData(timeDomainData);
    const bufferLength = timeDomainData.length;

    // Clear canvas with black background
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, width, height);

    // Calculate average and max amplitude for effects
    let sumAmplitude = 0;
    let maxAmplitude = 0;
    for (let i = 0; i < bufferLength; i++) {
      const amp = Math.abs(timeDomainData[i] - 128);
      sumAmplitude += amp;
      maxAmplitude = Math.max(maxAmplitude, amp);
    }
    const avgAmplitude = sumAmplitude / bufferLength;

    // Convert amplitude deviation to 0-255 scale for color function
    const amplitudeForColor = Math.min(255, avgAmplitude * 2 * sensitivity);

    // Get base color for the waveform (use center position 0.5)
    const baseColor = getColor(colorScheme, 0.5, amplitudeForColor, timeOffset);

    // Apply glow effect for high amplitude
    applyGlow(ctx, amplitudeForColor, baseColor);

    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Draw waveform with gradient based on x position
    const sliceWidth = width / bufferLength;
    const segmentSize = Math.max(1, Math.floor(bufferLength / 64)); // Draw in segments for color variation

    for (let seg = 0; seg < bufferLength; seg += segmentSize) {
      const segEnd = Math.min(seg + segmentSize, bufferLength);
      const position = seg / bufferLength;

      // Get color for this segment
      const segmentColor = getColor(colorScheme, position, amplitudeForColor, timeOffset);
      ctx.strokeStyle = segmentColor;

      ctx.beginPath();

      for (let i = seg; i < segEnd; i++) {
        const x = i * sliceWidth;

        // Convert byte value (0-255) to normalized position
        const value = timeDomainData[i] / 128.0;

        // Apply sensitivity to amplify the waveform deviation from center
        const amplifiedValue = 1 + (value - 1) * sensitivity;

        // Map to canvas y coordinate
        const y = (amplifiedValue * height) / 2;

        if (i === seg) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();
    }

    resetGlow(ctx);
  };

  /**
   * Bars visualization - classic frequency spectrum bars
   * Vertical bars with height proportional to frequency magnitude
   */
  const drawBars = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const { sensitivity, colorScheme } = paramsRef.current;
    const timeOffset = colorTimeRef.current;

    // Use pre-allocated buffer for frequency data
    const frequencyData = frequencyDataRef.current;
    if (!frequencyData) return;

    // Fill buffer with current frequency data
    analyser.getByteFrequencyData(frequencyData);

    // Clear canvas with black background
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, width, height);

    // Calculate bar count based on canvas width (64-128 bars)
    const barCount = Math.max(64, Math.min(128, Math.floor(width / 10)));
    const barWidth = width / barCount;
    const barGap = 1.5;

    // Use a subset of frequency data (lower frequencies are more interesting)
    const dataStep = Math.floor(frequencyData.length / barCount);

    for (let i = 0; i < barCount; i++) {
      // Sample frequency data
      const dataIndex = Math.min(i * dataStep, frequencyData.length - 1);
      const amplitude = frequencyData[dataIndex];

      // Apply sensitivity and normalize to 0-1
      const value = (amplitude / 255) * sensitivity;

      // Calculate bar height with minimum visibility
      const barHeight = Math.max(2, Math.min(value * height, height));

      // Get color based on bar position in spectrum and amplitude
      const position = i / barCount;
      const color = getColor(colorScheme, position, amplitude * sensitivity, timeOffset);

      // Apply glow for high amplitude bars
      applyGlow(ctx, amplitude * sensitivity, color);

      ctx.fillStyle = color;

      const x = i * barWidth + barGap / 2;
      const y = height - barHeight;

      ctx.fillRect(x, y, barWidth - barGap, barHeight);
    }

    resetGlow(ctx);
  };

  /**
   * Circular visualization - radial frequency display
   * Frequency data displayed as rays radiating from center
   */
  const drawCircular = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number
  ) => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const { sensitivity, colorScheme } = paramsRef.current;
    const timeOffset = colorTimeRef.current;

    // Use pre-allocated buffer for frequency data
    const frequencyData = frequencyDataRef.current;
    if (!frequencyData) return;

    // Fill buffer with current frequency data
    analyser.getByteFrequencyData(frequencyData);

    // Clear canvas with black background
    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, width, height);

    // Calculate center and base radius
    const centerX = width / 2;
    const centerY = height / 2;
    const minDimension = Math.min(width, height);
    const baseRadius = minDimension * 0.15; // Inner circle radius
    const maxRadius = minDimension * 0.45; // Maximum ray length

    // Number of rays (use all frequency bins for full circle)
    const rayCount = frequencyData.length;
    const angleStep = (Math.PI * 2) / rayCount;

    ctx.lineWidth = 1.5;
    ctx.lineCap = "round";

    // Draw rays radiating from center
    for (let i = 0; i < rayCount; i++) {
      const angle = i * angleStep - Math.PI / 2; // Start from top
      const amplitude = frequencyData[i];

      // Get frequency magnitude and apply sensitivity
      const magnitude = (amplitude / 255) * sensitivity;

      // Calculate ray length based on magnitude
      const rayLength = baseRadius + magnitude * (maxRadius - baseRadius);

      // Get color based on angle position around circle
      const position = i / rayCount;
      const color = getColor(colorScheme, position, amplitude * sensitivity, timeOffset);

      // Apply glow for high amplitude rays
      applyGlow(ctx, amplitude * sensitivity, color);

      ctx.strokeStyle = color;

      // Calculate start and end points
      const startX = centerX + Math.cos(angle) * baseRadius;
      const startY = centerY + Math.sin(angle) * baseRadius;
      const endX = centerX + Math.cos(angle) * rayLength;
      const endY = centerY + Math.sin(angle) * rayLength;

      // Draw the ray
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.stroke();
    }

    resetGlow(ctx);

    // Draw inner circle outline for visual anchor
    const innerCircleColor = getColor(colorScheme, 0.5, 100, timeOffset);
    ctx.strokeStyle = innerCircleColor;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(centerX, centerY, baseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  /**
   * Draw debug overlay with FPS counter
   */
  const drawDebugOverlay = (ctx: CanvasRenderingContext2D) => {
    const fps = fpsRef.current;

    // Draw FPS counter in top-left corner
    ctx.save();
    ctx.font = "12px monospace";
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    ctx.fillRect(8, 8, 60, 20);
    ctx.fillStyle = "#14b8a6";
    ctx.fillText(`FPS: ${fps}`, 12, 22);

    // Show user interaction message if needed
    if (needsUserInteractionRef.current) {
      ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
      ctx.fillRect(8, 32, 180, 20);
      ctx.fillStyle = "#f59e0b";
      ctx.fillText("Click to enable audio", 12, 46);
    }

    ctx.restore();
  };

  /**
   * Main render function - delegates to appropriate visualization mode
   */
  const render = (ctx: CanvasRenderingContext2D, width: number, height: number) => {
    const { visualizationMode, showDebug } = paramsRef.current;

    switch (visualizationMode) {
      case "waveform":
        drawWaveform(ctx, width, height);
        break;
      case "circular":
        drawCircular(ctx, width, height);
        break;
      case "bars":
      default:
        drawBars(ctx, width, height);
        break;
    }

    // Draw debug overlay if enabled
    if (showDebug) {
      drawDebugOverlay(ctx);
    }
  };

  /**
   * Start the animation loop
   */
  const startAnimation = useCallback(() => {
    // Cancel any existing animation
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    isAnimatingRef.current = true;
    frameCountRef.current = 0;
    lastFpsUpdateRef.current = performance.now();

    const animate = () => {
      if (!isAnimatingRef.current) return;

      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { width, height } = canvas;
      const now = performance.now();

      // Update FPS counter
      frameCountRef.current++;
      const elapsed = now - lastFpsUpdateRef.current;
      if (elapsed >= FPS_UPDATE_INTERVAL) {
        fpsRef.current = Math.round((frameCountRef.current * 1000) / elapsed);
        frameCountRef.current = 0;
        lastFpsUpdateRef.current = now;
      }

      // Update color time for rainbow animation (divide by 20 for smooth rotation)
      colorTimeRef.current = Date.now() / 20;

      // Render the appropriate visualization mode
      render(ctx, width, height);

      // Continue animation loop
      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animate();
  }, []);

  /**
   * Stop the animation loop
   */
  const stopAnimation = useCallback(() => {
    isAnimatingRef.current = false;

    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = 0;
    }

    // Draw static black background
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, []);

  /**
   * Clean up audio resources
   */
  const cleanupResources = useCallback(() => {
    stopAnimation();

    // Remove autoplay resume listener if exists
    if (resumeListenerRef.current) {
      document.removeEventListener("click", resumeListenerRef.current);
      resumeListenerRef.current = null;
    }
    needsUserInteractionRef.current = false;

    // Disconnect and clean up source
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Source may already be disconnected
      }
      sourceNodeRef.current = null;
    }

    // Stop all media stream tracks
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        track.stop();
      });
      mediaStreamRef.current = null;
    }

    // Disconnect analyser
    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Analyser may already be disconnected
      }
      analyserRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Clear pre-allocated buffers
    frequencyDataRef.current = null;
    timeDomainDataRef.current = null;

    sourceTypeRef.current = null;
  }, [stopAnimation]);

  /**
   * Set up audio source when audioSource prop changes
   */
  useEffect(() => {
    // Track if this effect is still mounted
    let isMounted = true;

    // If no audio source, clean up resources
    if (!audioSource) {
      cleanupResources();
      return;
    }

    // Set up new audio source
    const setupAudio = async () => {
      // Clean up previous resources first
      cleanupResources();

      try {
        // Create new audio context
        const ctx = createAudioContext();
        audioContextRef.current = ctx;

        // Handle browser autoplay policy - AudioContext may be suspended
        if (ctx.state === "suspended") {
          needsUserInteractionRef.current = true;

          // Create resume listener for user interaction
          const resumeAudio = () => {
            if (audioContextRef.current && audioContextRef.current.state === "suspended") {
              audioContextRef.current.resume().then(() => {
                needsUserInteractionRef.current = false;
              });
            }
            // Remove listener after first click
            if (resumeListenerRef.current) {
              document.removeEventListener("click", resumeListenerRef.current);
              resumeListenerRef.current = null;
            }
          };

          resumeListenerRef.current = resumeAudio;
          document.addEventListener("click", resumeAudio);
        }

        // Create analyser node with configurable FFT size
        const analyser = createAnalyser(ctx, fftSize);
        analyser.smoothingTimeConstant = paramsRef.current.smoothing;
        analyserRef.current = analyser;

        // Pre-allocate data buffers based on analyser's frequencyBinCount
        const bufferSize = analyser.frequencyBinCount;
        frequencyDataRef.current = new Uint8Array(bufferSize);
        timeDomainDataRef.current = new Uint8Array(bufferSize);

        if (audioSource === "microphone") {
          // Connect microphone
          const { source, stream } = await connectMicrophoneSource(ctx, analyser);

          // Check if still mounted before proceeding
          if (!isMounted) {
            source.disconnect();
            stream.getTracks().forEach((track) => track.stop());
            return;
          }

          sourceNodeRef.current = source;
          mediaStreamRef.current = stream;
          sourceTypeRef.current = "microphone";

          // Start visualization immediately for microphone
          startAnimation();
        } else if (audioSource instanceof File) {
          // Connect file source
          const source = await connectFileSource(ctx, analyser, audioSource);

          // Check if still mounted before proceeding
          if (!isMounted) {
            source.disconnect();
            return;
          }

          sourceNodeRef.current = source;
          sourceTypeRef.current = "file";

          // File playback will be controlled by isPlaying prop
          if (isPlaying) {
            source.start(0);
            startAnimation();
          }
        }
      } catch (error) {
        if (!isMounted) return;

        const message = error instanceof Error ? error.message : "Failed to initialize audio";
        onError?.(message);
        cleanupResources();
      }
    };

    setupAudio();

    // Cleanup on unmount or source change
    return () => {
      isMounted = false;
      cleanupResources();
    };
  }, [audioSource, fftSize]); // eslint-disable-line react-hooks/exhaustive-deps

  /**
   * Handle isPlaying changes for file playback
   */
  useEffect(() => {
    if (!audioContextRef.current || sourceTypeRef.current !== "file") return;

    if (isPlaying && sourceNodeRef.current) {
      // For AudioBufferSourceNode, we need to recreate if it has been used
      startAnimation();
    } else if (!isPlaying) {
      stopAnimation();
    }
  }, [isPlaying, startAnimation, stopAnimation]);

  /**
   * Handle canvas resize
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Initial resize
    handleResize();

    // Set up ResizeObserver
    const resizeObserver = new ResizeObserver(handleResize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    return () => {
      resizeObserver.disconnect();
    };
  }, [handleResize]);

  /**
   * Draw initial black background
   */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        display: "block",
        width: "100%",
        height: "100%",
      }}
    />
  );
}

export default AudioVisualizer;
