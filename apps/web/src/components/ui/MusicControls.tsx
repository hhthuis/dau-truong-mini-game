import React, { useEffect, useRef, useState } from 'react';
import musicSource from '../../assets/audio/background-music.mp3';
import './musicControls.css';

export const MusicControls: React.FC = () => {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(0.22);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;

    const startMusic = () => {
      void audio.play().then(() => {
        setPlaying(true);
        window.removeEventListener('pointerdown', startMusic);
        window.removeEventListener('keydown', startMusic);
      }).catch(() => setPlaying(false));
    };
    // Attempt autoplay, then retry on the first user gesture if the browser blocks it.
    startMusic();
    window.addEventListener('pointerdown', startMusic, { once: true });
    window.addEventListener('keydown', startMusic, { once: true });
    return () => {
      window.removeEventListener('pointerdown', startMusic);
      window.removeEventListener('keydown', startMusic);
    };
  }, []);

  const togglePlayback = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playing) {
      audio.pause();
      setPlaying(false);
      return;
    }
    try {
      await audio.play();
      setPlaying(true);
    } catch {
      setPlaying(false);
    }
  };

  const changeVolume = (nextVolume: number) => {
    setVolume(nextVolume);
    if (audioRef.current) audioRef.current.volume = nextVolume;
  };

  return (
    <aside className="music-controls" aria-label="Điều khiển nhạc nền">
      <audio ref={audioRef} src={musicSource} loop preload="metadata" />
      <button
        className="music-controls__toggle"
        type="button"
        onClick={() => void togglePlayback()}
        aria-label={playing ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
        aria-pressed={playing}
        title={playing ? 'Tắt nhạc nền' : 'Bật nhạc nền'}
      >
        {playing ? (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Zm9 0h-3a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1Z" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.7a1 1 0 0 1 1.5-.86l10.2 5.9a1.45 1.45 0 0 1 0 2.52l-10.2 5.9A1 1 0 0 1 8 18.3V5.7Z" /></svg>
        )}
      </button>
      <svg className="music-controls__speaker" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" />
        {volume > 0 ? <path d="M16 9a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" /> : <path d="m16 9 5 6m0-6-5 6" />}
      </svg>
      <input
        className="music-controls__volume"
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={(event) => changeVolume(Number(event.target.value))}
        aria-label="Âm lượng nhạc nền"
        title={`Âm lượng ${Math.round(volume * 100)}%`}
      />
    </aside>
  );
};
