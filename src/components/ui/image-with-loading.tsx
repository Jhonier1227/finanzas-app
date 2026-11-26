"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface ImageWithLoadingProps {
  src: string;
  alt: string;
  className?: string;
  width?: number | string;
  height?: number | string;
  fallbackSrc?: string;
  onError?: () => void;
  onLoad?: () => void;
}

export function ImageWithLoading({
  src,
  alt,
  className,
  width,
  height,
  fallbackSrc,
  onError,
  onLoad,
}: ImageWithLoadingProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  const handleLoad = () => {
    setIsLoading(false);
    onLoad?.();
  };

  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
    onError?.();
  };

  const srcToUse = hasError && fallbackSrc ? fallbackSrc : src;

  return (
    <div className={cn("relative inline-block overflow-hidden", className)} style={{ width, height }}>
      {isLoading && (
        <div
          className="absolute inset-0 animate-pulse bg-zinc-200 dark:bg-zinc-700 flex items-center justify-center"
          style={{ width, height }}
          aria-busy="true"
          aria-label="Cargando imagen..."
        >
          <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      <img
        src={srcToUse}
        alt={alt}
        className={cn(
          "transition-opacity duration-300 ease-out",
          isLoading ? "opacity-0" : "opacity-100",
          hasError ? "opacity-50" : ""
        )}
        onLoad={handleLoad}
        onError={handleError}
        style={{ width, height }}
      />
    </div>
  );
}