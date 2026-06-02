import { useState, useEffect, useCallback, useRef } from 'react';
import bgMusic from './audio/bg.mp3';
import crashSound from './audio/crash.mp3';

const bgAudio = new Audio(bgMusic);
bgAudio.loop = true;
const crashAudio = new Audio(crashSound);

const GAME_WIDTH = 400;
const GAME_HEIGHT = 600;
const BIRD_SIZE = 40;
const BIRD_X = 80;
const GRAVITY = 0.5;
const JUMP_STRENGTH = -9;
const PIPE_WIDTH = 60;
const PIPE_GAP = 160;
const PIPE_SPEED = 3;
const PIPE_SPAWN_INTERVAL = 1800;

interface Pipe {
  id: number;
  x: number;
  topHeight: number;
  passed: boolean;
}

type GameState = 'home' | 'idle' | 'playing' | 'gameOver';

export function App() {
  const [birdY, setBirdY] = useState(GAME_HEIGHT / 2 - BIRD_SIZE / 2);
  const [birdVelocity, setBirdVelocity] = useState(0);
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameState, setGameState] = useState<GameState>('home');
  const [birdRotation, setBirdRotation] = useState(0);

  const gameLoopRef = useRef<number | undefined>(undefined);
  const pipeSpawnRef = useRef<number | undefined>(undefined);
  const pipeIdRef = useRef<number>(0);

  // Audio
  useEffect(() => {
    if (gameState === 'playing') {
      crashAudio.pause();
      crashAudio.currentTime = 0;
      bgAudio.currentTime = 0;
      bgAudio.play();
    } else if (gameState === 'gameOver') {
      bgAudio.pause();
      bgAudio.currentTime = 0;
      crashAudio.currentTime = 0;
      crashAudio.play();
    } else {
      bgAudio.pause();
      bgAudio.currentTime = 0;
      crashAudio.pause();
      crashAudio.currentTime = 0;
    }
  }, [gameState]);

  const resetGame = useCallback(() => {
    setBirdY(GAME_HEIGHT / 2 - BIRD_SIZE / 2);
    setBirdVelocity(0);
    setPipes([]);
    setScore(0);
    setBirdRotation(0);
    setGameState('idle');
  }, []);

  const jump = useCallback(() => {
    if (gameState === 'idle') {
      setGameState('playing');
      setBirdVelocity(JUMP_STRENGTH);
    } else if (gameState === 'playing') {
      setBirdVelocity(JUMP_STRENGTH);
    } else if (gameState === 'gameOver') {
      resetGame();
    }
  }, [gameState, resetGame]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [jump]);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const spawnPipe = () => {
      const minHeight = 80;
      const maxHeight = GAME_HEIGHT - PIPE_GAP - minHeight;
      const topHeight = Math.random() * (maxHeight - minHeight) + minHeight;
      setPipes(prev => [...prev, { id: pipeIdRef.current++, x: GAME_WIDTH, topHeight, passed: false }]);
    };
    spawnPipe();
    pipeSpawnRef.current = window.setInterval(spawnPipe, PIPE_SPAWN_INTERVAL);
    return () => { if (pipeSpawnRef.current) clearInterval(pipeSpawnRef.current); };
  }, [gameState]);

  useEffect(() => {
    if (gameState !== 'playing') return;
    const gameLoop = () => {
      setBirdVelocity(prev => prev + GRAVITY);
      setBirdY(prev => Math.max(0, Math.min(prev + birdVelocity, GAME_HEIGHT - BIRD_SIZE)));
      setBirdRotation(Math.min(90, Math.max(-30, birdVelocity * 3)));
      setPipes(prev => {
        const newPipes = prev.map(p => ({ ...p, x: p.x - PIPE_SPEED })).filter(p => p.x > -PIPE_WIDTH);
        newPipes.forEach(p => {
          if (!p.passed && p.x + PIPE_WIDTH < BIRD_X) { p.passed = true; setScore(s => s + 1); }
        });
        return newPipes;
      });
      gameLoopRef.current = requestAnimationFrame(gameLoop);
    };
    gameLoopRef.current = requestAnimationFrame(gameLoop);
    return () => { if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current); };
  }, [gameState, birdVelocity]);

  useEffect(() => {
    if (gameState !== 'playing') return;
    if (birdY <= 0 || birdY >= GAME_HEIGHT - BIRD_SIZE) {
      setGameState('gameOver'); setHighScore(prev => Math.max(prev, score)); return;
    }
    const birdRight = BIRD_X + BIRD_SIZE, birdBottom = birdY + BIRD_SIZE;
    for (const pipe of pipes) {
      if (birdRight > pipe.x && BIRD_X < pipe.x + PIPE_WIDTH) {
        if (birdY < pipe.topHeight || birdBottom > pipe.topHeight + PIPE_GAP) {
          setGameState('gameOver'); setHighScore(prev => Math.max(prev, score)); return;
        }
      }
    }
  }, [birdY, pipes, gameState, score]);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-b from-cyan-400 to-cyan-600 p-4">

      {/* Score bar — hidden on home screen */}
      {gameState !== 'home' && (
        <div className="flex gap-8 mb-4">
          <div className="bg-white/20 backdrop-blur rounded-xl px-6 py-2">
            <span className="text-white text-xl font-bold">Score: {score}</span>
          </div>
          <div className="bg-white/20 backdrop-blur rounded-xl px-6 py-2">
            <span className="text-white text-xl font-bold">Best: {highScore}</span>
          </div>
        </div>
      )}

      {/* ── GAME CANVAS ── */}
      <div
        className="relative overflow-hidden rounded-2xl shadow-2xl border-4 border-white/30"
        style={{ width: GAME_WIDTH, height: GAME_HEIGHT, cursor: gameState !== 'home' ? 'pointer' : 'default' }}
        onClick={gameState !== 'home' ? jump : undefined}
      >
        {/* Sky */}
        <div className="absolute inset-0 bg-gradient-to-b from-sky-300 via-sky-400 to-sky-500" />

        {/* Clouds */}
        <div className="absolute top-10 left-10 w-20 h-8 bg-white/60 rounded-full" />
        <div className="absolute top-6 left-16 w-12 h-6 bg-white/60 rounded-full" />
        <div className="absolute top-20 right-20 w-24 h-10 bg-white/60 rounded-full" />
        <div className="absolute top-16 right-12 w-14 h-7 bg-white/60 rounded-full" />
        <div className="absolute top-40 left-1/3 w-16 h-6 bg-white/50 rounded-full" />

        {/* Ground */}
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-amber-600 via-amber-500 to-green-500">
          <div className="absolute top-0 left-0 right-0 h-4 bg-green-600" />
          <div className="absolute top-1 left-0 right-0 h-2 bg-green-500" />
        </div>

        {/* Pipes (only during gameplay) */}
        {gameState !== 'home' && pipes.map(pipe => (
          <div key={pipe.id}>
            <div className="absolute" style={{ left: pipe.x, top: 0, width: PIPE_WIDTH, height: pipe.topHeight }}>
              <div className="w-full h-full bg-gradient-to-r from-green-600 via-green-500 to-green-600 border-x-4 border-green-800" />
              <div className="absolute bottom-0 -left-1 bg-gradient-to-r from-green-700 via-green-500 to-green-700 border-2 border-green-800 rounded-sm"
                style={{ width: PIPE_WIDTH + 8, height: 30 }} />
            </div>
            <div className="absolute" style={{ left: pipe.x, top: pipe.topHeight + PIPE_GAP, width: PIPE_WIDTH, height: GAME_HEIGHT - pipe.topHeight - PIPE_GAP }}>
              <div className="absolute top-0 -left-1 bg-gradient-to-r from-green-700 via-green-500 to-green-700 border-2 border-green-800 rounded-sm"
                style={{ width: PIPE_WIDTH + 8, height: 30 }} />
              <div className="w-full h-full bg-gradient-to-r from-green-600 via-green-500 to-green-600 border-x-4 border-green-800" />
            </div>
          </div>
        ))}

        {/* Bird (hidden on home screen) */}
        {gameState !== 'home' && (
          <div className="absolute transition-transform duration-75"
            style={{ left: BIRD_X, top: birdY, width: BIRD_SIZE, height: BIRD_SIZE, transform: `rotate(${birdRotation}deg)` }}>
            <div className="relative w-full h-full">
              <div className="absolute inset-0 bg-gradient-to-br from-yellow-300 via-yellow-400 to-orange-400 rounded-full shadow-lg" />
              <div className="absolute bottom-1 left-1/2 -translate-x-1/2 w-6 h-5 bg-gradient-to-b from-yellow-100 to-yellow-200 rounded-full" />
              <div className="absolute top-2 right-1 w-4 h-4 bg-white rounded-full" />
              <div className="absolute top-3 right-1 w-2 h-2 bg-black rounded-full" />
              <div className="absolute top-1/2 -right-2 w-4 h-3 bg-gradient-to-r from-orange-500 to-red-500 rounded-r-full -translate-y-1/2" />
              <div className="absolute top-1/2 left-1 w-5 h-4 bg-gradient-to-br from-yellow-500 to-orange-500 rounded-full -translate-y-1/2"
                style={{ animation: gameState === 'playing' ? 'flap 0.15s ease-in-out infinite alternate' : 'none' }} />
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════
            HOME SCREEN OVERLAY
        ══════════════════════════════════════════ */}
        {gameState === 'home' && (
          <div className="absolute inset-0 flex flex-col items-center justify-between py-10 px-6">

            {/* Top: High score pill */}
            <div className="flex items-center gap-2 bg-white/25 backdrop-blur-sm rounded-full px-5 py-2 border border-white/40 mt-2">
              <span className="text-lg">🏆</span>
              <span className="text-white font-bold text-sm" style={{ fontFamily: "'Fredoka One', cursive", letterSpacing: 1 }}>
                Best: {highScore}
              </span>
            </div>

            {/* Middle: Bird + Title */}
            <div className="flex flex-col items-center gap-3">
              {/* Floating bird mascot */}
              <div style={{ animation: 'homeFloat 2s ease-in-out infinite', width: 80, height: 80, position: 'relative' }}>
                <div className="absolute inset-0 rounded-full shadow-2xl"
                  style={{ background: 'linear-gradient(135deg,#fde047,#fb923c)' }} />
                <div className="absolute rounded-full bg-white" style={{ width: 24, height: 24, top: 12, right: 8 }} />
                <div className="absolute rounded-full bg-gray-900" style={{ width: 12, height: 12, top: 17, right: 10 }} />
                <div className="absolute rounded-full bg-white" style={{ width: 5, height: 5, top: 17, right: 20 }} />
                <div className="absolute rounded-full" style={{ width: 30, height: 22, bottom: 8, left: '50%', transform: 'translateX(-50%)', background: 'linear-gradient(180deg,#fef9c3,#fde68a)' }} />
                <div className="absolute rounded-r-full" style={{ width: 22, height: 15, top: '50%', right: -11, transform: 'translateY(-50%)', background: 'linear-gradient(90deg,#f97316,#ef4444)' }} />
                <div style={{ animation: 'wingFlap 0.18s ease-in-out infinite alternate', position: 'absolute', width: 28, height: 20, top: '50%', left: 6, borderRadius: '50%', background: 'linear-gradient(135deg,#fbbf24,#f97316)', transform: 'translateY(-50%)' }} />
              </div>

              {/* Game title */}
              <div className="text-center" style={{ animation: 'titlePop 0.6s cubic-bezier(.22,1,.36,1) both' }}>
                <div className="text-white/80 uppercase tracking-widest mb-1" style={{ fontSize: 11, fontFamily: 'sans-serif', letterSpacing: 4 }}>
                  welcome to
                </div>
                <div className="leading-tight drop-shadow-lg" style={{ fontFamily: "'Fredoka One', cursive", fontSize: 46, color: '#fff', textShadow: '0 4px 0 rgba(0,0,0,0.2), 0 8px 20px rgba(0,0,0,0.15)' }}>
                  Vansh's
                </div>
                <div className="leading-tight" style={{ fontFamily: "'Fredoka One', cursive", fontSize: 38, color: '#fde047', textShadow: '0 3px 0 #b45309, 0 6px 20px rgba(0,0,0,0.25)' }}>
                  Bird Game
                </div>
              </div>

              {/* Tagline */}
              <p className="text-white/80 text-center text-xs tracking-wide mt-1" style={{ fontFamily: 'sans-serif' }}>
                Dodge the pipes · Beat your best score
              </p>
            </div>

            {/* Bottom: Begin button */}
            <div className="flex flex-col items-center gap-3">
              <button
                onClick={() => setGameState('idle')}
                className="rounded-2xl px-14 py-4 font-bold text-2xl border-b-4 active:border-b-0 active:mt-1 transition-all"
                style={{
                  fontFamily: "'Fredoka One', cursive",
                  background: 'linear-gradient(180deg, #4ade80 0%, #16a34a 100%)',
                  borderColor: '#14532d',
                  color: '#fff',
                  textShadow: '0 2px 0 rgba(0,0,0,0.2)',
                  boxShadow: '0 6px 24px rgba(0,0,0,0.25)',
                  letterSpacing: 2,
                  animation: 'btnPop 2s ease-in-out infinite',
                }}
                onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.05)')}
                onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
              >
                🐦 BEGIN
              </button>
              <p className="text-white/60 text-xs" style={{ fontFamily: 'sans-serif' }}>
              </p>
            </div>

          </div>
        )}

        {/* IDLE overlay */}
        {gameState === 'idle' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20">
            <div className="text-white text-2xl font-bold animate-bounce drop-shadow-lg">Click or Press SPACE</div>
            <div className="text-white text-lg mt-2 drop-shadow">to Start!</div>
          </div>
        )}

        {/* GAME OVER overlay */}
        {gameState === 'gameOver' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/40">
            <div className="bg-white/90 backdrop-blur rounded-2xl p-8 text-center shadow-2xl">
              <h2 className="text-3xl font-bold text-red-500 mb-4">Game Over!</h2>
              <div className="text-2xl font-bold text-gray-800 mb-2">Score: {score}</div>
              <div className="text-lg text-gray-600 mb-6">Best: {highScore}</div>
              <div className="flex gap-3 justify-center">
                <button onClick={(e) => { e.stopPropagation(); jump(); }}
                  className="px-6 py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-bold rounded-full shadow-lg hover:scale-105 transition-all">
                  Play Again
                </button>
                <button onClick={(e) => { e.stopPropagation(); setGameState('home'); setBirdY(GAME_HEIGHT / 2 - BIRD_SIZE / 2); setBirdVelocity(0); setPipes([]); setScore(0); setBirdRotation(0); }}
                  className="px-6 py-3 bg-gradient-to-r from-sky-500 to-sky-600 text-white font-bold rounded-full shadow-lg hover:scale-105 transition-all">
                  🏠 Home
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fredoka+One&display=swap');

        @keyframes flap {
          0%   { transform: translateY(-50%) rotate(-20deg); }
          100% { transform: translateY(-50%) rotate(20deg); }
        }
        @keyframes homeFloat {
          0%, 100% { transform: translateY(0px) rotate(-4deg); }
          50%       { transform: translateY(-14px) rotate(4deg); }
        }
        @keyframes wingFlap {
          0%   { transform: translateY(-50%) rotate(-25deg); }
          100% { transform: translateY(-50%) rotate(25deg); }
        }
        @keyframes titlePop {
          0%   { opacity: 0; transform: scale(0.7) translateY(10px); }
          100% { opacity: 1; transform: scale(1) translateY(0); }
        }
        @keyframes btnPop {
          0%, 100% { box-shadow: 0 6px 24px rgba(0,0,0,0.25), 0 0 0 0 rgba(74,222,128,0.5); }
          50%       { box-shadow: 0 6px 24px rgba(0,0,0,0.25), 0 0 0 10px rgba(74,222,128,0); }
        }
      `}</style>
    </div>
  );
}