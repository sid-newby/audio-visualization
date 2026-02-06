"use client";

import { useRef } from "react";

/**
 * Props for the AudioSourceSelector component
 */
export interface AudioSourceSelectorProps {
  sourceType: "microphone" | "file" | null;
  onMicrophoneSelect: () => void;
  onFileSelect: (file: File) => void;
  fileName: string | null;
  isMicActive: boolean;
  error: string | null;
}

/**
 * Microphone icon component
 */
function MicrophoneIcon({ className }: { className?: string }) {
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
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
    </svg>
  );
}

/**
 * Upload/File icon component
 */
function UploadIcon({ className }: { className?: string }) {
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
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="17 8 12 3 7 8" />
      <line x1="12" x2="12" y1="3" y2="15" />
    </svg>
  );
}

/**
 * AudioSourceSelector Component
 *
 * Allows users to select between microphone input or audio file upload
 * for audio visualization. Displays active source state and any errors.
 */
export function AudioSourceSelector({
  sourceType,
  onMicrophoneSelect,
  onFileSelect,
  fileName,
  isMicActive,
  error,
}: AudioSourceSelectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelect(file);
    }
    // Reset input so the same file can be selected again
    e.target.value = "";
  };

  const isMicSelected = sourceType === "microphone";
  const isFileSelected = sourceType === "file";

  return (
    <div className="bg-black/60 backdrop-blur-xl border border-border rounded-xl p-3">
      {/* Source Buttons */}
      <div className="flex items-center gap-2">
        {/* Microphone Button */}
        <button
          onClick={onMicrophoneSelect}
          className={`
            flex items-center gap-2 px-3 py-2 rounded-lg
            border transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-accent-teal focus:ring-offset-1 focus:ring-offset-black
            ${
              isMicSelected && isMicActive
                ? "bg-accent-teal/20 border-accent-teal text-accent-teal"
                : "bg-surface/50 border-border text-muted hover:bg-surface hover:text-foreground hover:border-foreground/30"
            }
          `}
          aria-label="Use microphone input"
          title="Use microphone input"
        >
          <MicrophoneIcon
            className={`w-4 h-4 ${isMicActive ? "animate-pulse" : ""}`}
          />
          <span className="text-xs font-medium">Mic</span>
        </button>

        {/* File Upload Button */}
        <button
          onClick={handleFileButtonClick}
          className={`
            flex items-center gap-2 px-3 py-2 rounded-lg
            border transition-all duration-200
            focus:outline-none focus:ring-2 focus:ring-accent-teal focus:ring-offset-1 focus:ring-offset-black
            ${
              isFileSelected
                ? "bg-accent-teal/20 border-accent-teal text-accent-teal"
                : "bg-surface/50 border-border text-muted hover:bg-surface hover:text-foreground hover:border-foreground/30"
            }
          `}
          aria-label="Upload audio file"
          title="Upload audio file"
        >
          <UploadIcon className="w-4 h-4" />
          <span className="text-xs font-medium">File</span>
        </button>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFileChange}
          className="hidden"
          aria-hidden="true"
        />

        {/* Status Display */}
        {(isMicActive || fileName) && (
          <div className="flex items-center gap-2 ml-2 px-2 py-1 rounded-md bg-surface/30">
            {isMicActive && (
              <>
                <span className="w-2 h-2 rounded-full bg-accent-teal animate-pulse" />
                <span className="text-xs text-foreground/80">Listening</span>
              </>
            )}
            {fileName && !isMicActive && (
              <span
                className="text-xs text-foreground/80 truncate max-w-[120px]"
                title={fileName}
              >
                {fileName}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="mt-2 px-2 py-1.5 rounded-md bg-red-500/10 border border-red-500/30">
          <p className="text-xs text-red-400">{error}</p>
        </div>
      )}
    </div>
  );
}

export default AudioSourceSelector;
