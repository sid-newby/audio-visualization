/**
 * WebAudio utility functions for audio visualization
 */

// ============================================================================
// Types
// ============================================================================

export type AudioSourceType = "microphone" | "file" | null;

export interface AudioVisualizerState {
  isPlaying: boolean;
  audioContext: AudioContext | null;
  analyser: AnalyserNode | null;
  sourceNode: AudioBufferSourceNode | MediaStreamAudioSourceNode | null;
  sourceType: AudioSourceType;
  mediaStream: MediaStream | null;
}

export function createInitialState(): AudioVisualizerState {
  return {
    isPlaying: false,
    audioContext: null,
    analyser: null,
    sourceNode: null,
    sourceType: null,
    mediaStream: null,
  };
}

// ============================================================================
// AudioContext Creation
// ============================================================================

/**
 * Create and resume an AudioContext, handling browser prefixes
 */
export function createAudioContext(): AudioContext {
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;

  if (!AudioContextClass) {
    throw new Error("Web Audio API is not supported in this browser");
  }

  const ctx = new AudioContextClass();

  // Resume context if suspended (required for user gesture policy)
  if (ctx.state === "suspended") {
    ctx.resume();
  }

  return ctx;
}

// ============================================================================
// Analyser Node
// ============================================================================

/**
 * Create an AnalyserNode with configurable FFT size
 * @param ctx - AudioContext to use
 * @param fftSize - FFT size (must be power of 2, default 2048)
 */
export function createAnalyser(
  ctx: AudioContext,
  fftSize: number = 2048
): AnalyserNode {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = fftSize;
  analyser.smoothingTimeConstant = 0.8;
  return analyser;
}

// ============================================================================
// Data Extraction
// ============================================================================

/**
 * Extract byte frequency data from analyser as Uint8Array
 */
export function getFrequencyData(analyser: AnalyserNode): Uint8Array {
  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(dataArray);
  return dataArray;
}

/**
 * Extract time domain waveform data from analyser as Uint8Array
 */
export function getTimeDomainData(analyser: AnalyserNode): Uint8Array {
  const dataArray = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteTimeDomainData(dataArray);
  return dataArray;
}

// ============================================================================
// Audio Sources
// ============================================================================

/**
 * Request microphone permission and connect to analyser
 * @returns MediaStreamAudioSourceNode and MediaStream for cleanup
 */
export async function connectMicrophoneSource(
  ctx: AudioContext,
  analyser: AnalyserNode
): Promise<{ source: MediaStreamAudioSourceNode; stream: MediaStream }> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  const source = ctx.createMediaStreamSource(stream);
  source.connect(analyser);
  // Note: Don't connect analyser to destination to avoid feedback

  return { source, stream };
}

/**
 * Decode audio file and create buffer source connected to analyser
 * @returns AudioBufferSourceNode (call .start() to begin playback)
 */
export async function connectFileSource(
  ctx: AudioContext,
  analyser: AnalyserNode,
  file: File
): Promise<AudioBufferSourceNode> {
  const arrayBuffer = await file.arrayBuffer();
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(analyser);
  analyser.connect(ctx.destination); // Connect to speakers for file playback

  return source;
}

/**
 * Clean up audio resources
 */
export function cleanupAudio(state: AudioVisualizerState): void {
  if (state.sourceNode) {
    state.sourceNode.disconnect();
  }
  if (state.mediaStream) {
    state.mediaStream.getTracks().forEach((track) => track.stop());
  }
  if (state.analyser) {
    state.analyser.disconnect();
  }
  if (state.audioContext && state.audioContext.state !== "closed") {
    state.audioContext.close();
  }
}
