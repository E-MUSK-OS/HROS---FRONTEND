'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  MoreVertical,
  Download,
  Gauge,
  PictureInPicture2,
  Check,
} from 'lucide-react';

interface ChatVideoPlayerProps {
  src: string;
  onDownload?: () => void;
  allowDownload?: boolean;
}

const SPEED_OPTIONS = [0.5, 1, 1.25, 1.5, 2];

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function ChatVideoPlayer({ src, onDownload, allowDownload = true }: ChatVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);
  const [speedSubOpen, setSpeedSubOpen] = useState(false);
  const [supportsPiP, setSupportsPiP] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const applyWhiteControlStyle = (el: HTMLButtonElement | null) => {
    if (!el) return;
    el.style.setProperty('background-color', 'rgba(255, 255, 255, 0.18)', 'important');
    el.style.setProperty('border', '1px solid rgba(255, 255, 255, 0.45)', 'important');
    el.style.setProperty('color', '#ffffff', 'important');
    el.style.setProperty('opacity', '1', 'important');
    el.style.setProperty('box-shadow', 'none', 'important');
    const svg = el.querySelector('svg');
    if (svg) {
      svg.style.setProperty('color', '#ffffff', 'important');
      svg.style.setProperty('stroke', 'currentColor', 'important');
      svg.style.setProperty('opacity', '1', 'important');
      svg.querySelectorAll('*').forEach((child) => {
        (child as SVGElement).style.setProperty('color', '#ffffff', 'important');
        (child as SVGElement).style.setProperty('stroke', 'currentColor', 'important');
        (child as SVGElement).style.setProperty('opacity', '1', 'important');
      });
    }
  };

  const handleControlHover = (el: HTMLButtonElement, hovered: boolean) => {
    el.style.setProperty(
      'background-color',
      hovered ? 'rgba(255, 255, 255, 0.30)' : 'rgba(255, 255, 255, 0.18)',
      'important'
    );
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(document.fullscreenElement === containerRef.current);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    setSupportsPiP(
      typeof document !== 'undefined' &&
        'pictureInPictureEnabled' in document &&
        Boolean((document as any).pictureInPictureEnabled)
    );
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      setSpeedSubOpen(false);
      return;
    }
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const togglePlay = (e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
    } else {
      v.pause();
    }
  };

  const toggleMute = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;
    const next = parseFloat(e.target.value);
    v.currentTime = next;
    setCurrentTime(next);
  };

  const handleFullscreen = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    const el = containerRef.current || videoRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {});
    } else if ((videoRef.current as any)?.webkitEnterFullscreen) {
      (videoRef.current as any).webkitEnterFullscreen();
    }
  };

  const handleSelectSpeed = (rate: number) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setPlaybackRate(rate);
    setSpeedSubOpen(false);
    setMenuOpen(false);
  };

  const handlePiP = async () => {
    const v = videoRef.current as any;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (v.requestPictureInPicture) {
        await v.requestPictureInPicture();
      }
    } catch {
      // ignore PiP errors
    } finally {
      setMenuOpen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={(e) => e.stopPropagation()}
      className={`relative w-full bg-black select-none group/vid ${
        isFullscreen ? 'h-screen w-screen flex items-center justify-center' : ''
      }`}
    >
      <video
        ref={videoRef}
        src={src}
        preload="metadata"
        playsInline
        onClick={togglePlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(videoRef.current?.duration || 0)}
        className={
          isFullscreen
            ? 'w-full h-full max-h-screen object-contain bg-black block cursor-pointer'
            : 'w-full h-auto min-h-[180px] sm:min-h-[220px] max-h-[380px] bg-black block cursor-pointer'
        }
      />

      {/* Custom HROS Controls Overlay */}
      <div
        style={{ backgroundColor: '#111827' }}
        className="absolute inset-x-0 bottom-0 px-2.5 pt-2 pb-2 space-y-1.5"
      >
        <div className="flex items-center justify-between gap-1.5 text-white">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={togglePlay}
              ref={applyWhiteControlStyle}
              onMouseEnter={(e) => handleControlHover(e.currentTarget, true)}
              onMouseLeave={(e) => handleControlHover(e.currentTarget, false)}
              aria-label={playing ? 'Pause video' : 'Play video'}
              className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffffff]"
            >
              {playing ? <Pause className="w-4 h-4 opacity-100" /> : <Play className="w-4 h-4 fill-current opacity-100" />}
            </button>

            <span
              ref={(el) => {
                if (el) el.style.setProperty('color', '#ffffff', 'important');
              }}
              className="text-[11px] font-medium tabular-nums text-white whitespace-nowrap"
            >
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0 relative" ref={menuRef}>
            <button
              type="button"
              onClick={toggleMute}
              ref={applyWhiteControlStyle}
              onMouseEnter={(e) => handleControlHover(e.currentTarget, true)}
              onMouseLeave={(e) => handleControlHover(e.currentTarget, false)}
              aria-label={muted ? 'Unmute video' : 'Mute video'}
              className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffffff]"
            >
              {muted ? <VolumeX className="w-4 h-4 opacity-100" /> : <Volume2 className="w-4 h-4 opacity-100" />}
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              ref={applyWhiteControlStyle}
              onMouseEnter={(e) => handleControlHover(e.currentTarget, true)}
              onMouseLeave={(e) => handleControlHover(e.currentTarget, false)}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffffff]"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 opacity-100" /> : <Maximize2 className="w-3.5 h-3.5 opacity-100" />}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              ref={applyWhiteControlStyle}
              onMouseEnter={(e) => handleControlHover(e.currentTarget, true)}
              onMouseLeave={(e) => handleControlHover(e.currentTarget, false)}
              aria-label="More options"
              aria-expanded={menuOpen}
              className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ffffff]"
            >
              <MoreVertical className="w-4 h-4 opacity-100" />
            </button>

            {/* Custom HROS-themed More Options Dropdown */}
            {menuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-0 bottom-9 z-30 w-48 rounded-xl border border-[#7DA0CA]/45 dark:border-slate-700/80 bg-white dark:bg-[#0B162A] shadow-xl py-1.5 text-xs text-[#021024] dark:text-slate-100"
              >
                {!speedSubOpen ? (
                  <>
                    {allowDownload && onDownload && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onDownload();
                        }}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[#EAF4FC] dark:hover:bg-slate-800/80 text-[#021024] dark:text-slate-100 font-medium transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0" />
                        <span>Download</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setSpeedSubOpen(true)}
                      className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-[#EAF4FC] dark:hover:bg-slate-800/80 text-[#021024] dark:text-slate-100 font-medium transition cursor-pointer"
                    >
                      <span className="flex items-center gap-2.5">
                        <Gauge className="w-3.5 h-3.5 text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0" />
                        <span>Playback speed</span>
                      </span>
                      <span className="text-[11px] font-bold text-[#2563EB] dark:text-[#C1E8FF]">
                        {playbackRate === 1 ? 'Normal' : `${playbackRate}x`}
                      </span>
                    </button>

                    {supportsPiP && (
                      <button
                        type="button"
                        onClick={handlePiP}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-[#EAF4FC] dark:hover:bg-slate-800/80 text-[#021024] dark:text-slate-100 font-medium transition cursor-pointer"
                      >
                        <PictureInPicture2 className="w-3.5 h-3.5 text-[#1E4D7B] dark:text-[#7DA0CA] shrink-0" />
                        <span>Picture in picture</span>
                      </button>
                    )}
                  </>
                ) : (
                  <div>
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1E4D7B] dark:text-[#7DA0CA] border-b border-[#C1E8FF]/60 dark:border-slate-800">
                      Playback speed
                    </div>
                    {SPEED_OPTIONS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => handleSelectSpeed(rate)}
                        className="w-full px-3 py-1.5 flex items-center justify-between text-left hover:bg-[#EAF4FC] dark:hover:bg-slate-800/80 text-[#021024] dark:text-slate-100 font-medium transition cursor-pointer"
                      >
                        <span>{rate === 1 ? 'Normal' : `${rate}x`}</span>
                        {playbackRate === rate && (
                          <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#C1E8FF]" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          onChange={handleSeek}
          aria-label="Seek video"
          className="w-full h-1 accent-[#38BDF8] bg-white/30 rounded-full cursor-pointer"
        />
      </div>
    </div>
  );
}
