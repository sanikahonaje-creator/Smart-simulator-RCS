/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, type FormEvent, useRef, Suspense } from 'react';
import { 
  Home, 
  Settings, 
  Info, 
  Cpu, 
  Car, 
  CircleDot, 
  Mic, 
  Zap, 
  Thermometer, 
  Moon, 
  Sun,
  Volume2,
  VolumeX,
  RotateCcw,
  Play,
  Square,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Maximize2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stars, PerspectiveCamera, Environment, Grid, Html } from '@react-three/drei';
import * as THREE from 'three';

// --- Types ---
type Tab = 'home' | 'simulators' | 'settings' | 'about';
type SimulatorType = 'car' | 'traffic' | 'voice' | 'led' | 'temp';

interface AppSettings {
  darkMode: boolean;
  soundEnabled: boolean;
}

// --- 3D Components ---

const OBSTACLES = [
  { pos: [5, 0, 5], size: [2, 4, 2] },
  { pos: [-8, 0, 10], size: [3, 2, 3] },
  { pos: [12, 0, -5], size: [1.5, 6, 1.5] },
  { pos: [-5, 0, -12], size: [4, 1, 4] },
  { pos: [0, 0, 15], size: [2, 2, 2] },
  { pos: [15, 0, 15], size: [3, 3, 3] },
];

const Rover = ({ position, rotation, speed, isRunning }: { position: [number, number, number], rotation: [number, number, number], speed: number, isRunning: boolean }) => {
  const group = useRef<THREE.Group>(null);
  const wheelsRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (isRunning && speed > 0 && wheelsRef.current) {
      wheelsRef.current.children.forEach((wheel) => {
        wheel.rotation.x += speed * delta * 0.1;
      });
    }
  });

  return (
    <group ref={group} position={position} rotation={rotation}>
      {/* Square Chassis */}
      <mesh position={[0, 0.4, 0]} castShadow>
        <boxGeometry args={[1.2, 0.6, 1.8]} />
        <meshStandardMaterial color="#ef4444" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Detail Plates */}
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[1.0, 0.05, 1.4]} />
        <meshStandardMaterial color="#450a0a" metalness={0.8} />
      </mesh>

      {/* Camera / Sensor Neck (Square) */}
      <mesh position={[0, 0.9, 0.6]} castShadow>
        <boxGeometry args={[0.2, 0.5, 0.2]} />
        <meshStandardMaterial color="#1a1a1a" />
      </mesh>

      {/* Mission Head */}
      <mesh position={[0, 1.15, 0.6]} castShadow>
        <boxGeometry args={[0.5, 0.3, 0.4]} />
        <meshStandardMaterial color="#ef4444" />
        <mesh position={[0, 0, 0.22]}>
          <boxGeometry args={[0.3, 0.15, 0.05]} />
          <meshBasicMaterial color="#00ffff" />
        </mesh>
      </mesh>

      {/* Realistic Heavy Duty Wheels */}
      <group ref={wheelsRef}>
        {[
          [-0.7, 0.3, 0.6], [0.7, 0.3, 0.6],
          [-0.7, 0.3, -0.6], [0.7, 0.3, -0.6],
          [-0.7, 0.3, 0], [0.7, 0.3, 0]
        ].map((pos, idx) => (
          <group key={idx} position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.3, 0.3, 0.25, 24]} />
              <meshStandardMaterial color="#0a0a0a" roughness={1} />
            </mesh>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.31, 0.31, 0.05, 8]} />
              <meshStandardMaterial color="#ef4444" metalness={0.5} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Antennas */}
      <mesh position={[0.4, 0.8, -0.5]}>
        <cylinderGeometry args={[0.015, 0.015, 1.2]} />
        <meshStandardMaterial color="#404040" />
      </mesh>
      
      {/* Navigation Lights */}
      {isRunning && (
        <>
          <pointLight position={[0, 1.2, 0.8]} color="#00ffff" intensity={5} distance={3} />
          <mesh position={[0, 0.4, 0.95]}>
             <boxGeometry args={[0.4, 0.1, 0.05]} />
             <meshBasicMaterial color="#ffffff" />
          </mesh>
        </>
      )}
    </group>
  );
};

const Obstacles = () => {
  return (
    <>
      {OBSTACLES.map((obs, i) => (
        <mesh key={i} position={obs.pos as [number, number, number]} castShadow receiveShadow>
          <boxGeometry args={obs.size as [number, number, number]} />
          <meshStandardMaterial 
            color="#083344" 
            emissive="#06b6d4" 
            emissiveIntensity={0.2}
            roughness={0.1}
            metalness={0.9} 
          />
          <lineSegments>
             <edgesGeometry args={[new THREE.BoxGeometry(...obs.size)]} />
             <lineBasicMaterial color="#22d3ee" linewidth={2} />
          </lineSegments>
        </mesh>
      ))}
    </>
  );
};

interface RoverControllerProps {
  isRunning: boolean;
  speed: number;
  joystickData: { x: number, y: number };
  onUpdate: (pos: [number, number, number], rot: [number, number, number], direction: string) => void;
  pos: [number, number, number];
  rot: [number, number, number];
}

const RoverController = ({ isRunning, speed, joystickData, onUpdate, pos, rot }: RoverControllerProps) => {
  const lastUpdateRef = useRef(0);

  useFrame((state, delta) => {
    if (!isRunning) return;

    const moveSpeed = (joystickData.y * (speed / 30)) * 0.1;
    const turnSpeed = -joystickData.x * 0.08;

    const nextRY = rot[1] + turnSpeed;
    const nextZ = pos[2] + Math.cos(nextRY) * moveSpeed;
    const nextX = pos[0] + Math.sin(nextRY) * moveSpeed;

    // Use current settings to check collision
    let collision = false;
    for (const obs of OBSTACLES) {
      const dx = Math.abs(nextX - obs.pos[0]);
      const dz = Math.abs(nextZ - obs.pos[2]);
      if (dx < (obs.size[0] / 2 + 0.8) && dz < (obs.size[2] / 2 + 1.1)) {
        collision = true;
        break;
      }
    }

    if (!collision) {
      const newPos: [number, number, number] = [nextX, pos[1], nextZ];
      const newRot: [number, number, number] = [rot[0], nextRY, rot[2]];
      
      let newDirection = 'Neutral';
      if (joystickData.y > 0.1) newDirection = 'Forward';
      else if (joystickData.y < -0.1) newDirection = 'Backward';
      else if (joystickData.x > 0.1) newDirection = 'Right';
      else if (joystickData.x < -0.1) newDirection = 'Left';

      // Only update state if values changed significantly or every few frames to avoid render overhead
      const now = state.clock.elapsedTime;
      if (now - lastUpdateRef.current > 0.02) { // 50fps max for React UI
        onUpdate(newPos, newRot, newDirection);
        lastUpdateRef.current = now;
      }
    }
  });

  return null;
};

const CarSimulator = () => {
  const [speed, setSpeed] = useState(0);
  const [direction, setDirection] = useState('Neutral');
  const [battery, setBattery] = useState(85);
  const [isRunning, setIsRunning] = useState(false);
  
  const [pos, setPos] = useState<[number, number, number]>([0, 0, 0]);
  const [rot, setRot] = useState<[number, number, number]>([0, 0, 0]);
  
  const [joystickData, setJoystickData] = useState({ x: 0, y: 0 });
  const joystickRef = useRef<HTMLDivElement>(null);
  const [isJoystickActive, setIsJoystickActive] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
      interval = setInterval(() => {
        setBattery(prev => Math.max(0, prev - (speed > 0 ? speed / 3000 : 0.005)));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, speed]);

  const reset = () => {
    setSpeed(0);
    setDirection('Neutral');
    setIsRunning(false);
    setPos([0, 0, 0]);
    setRot([0, 0, 0]);
  };

  const handleJoystick = (e: React.MouseEvent | React.TouchEvent) => {
    if (!joystickRef.current || !isJoystickActive) return;
    
    const rect = joystickRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    
    let clientX, clientY;
    if ('touches' in e) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = (e as React.MouseEvent).clientX;
      clientY = (e as React.MouseEvent).clientY;
    }
    
    const rawDx = (clientX - centerX) / (rect.width / 2);
    const rawDy = -(clientY - centerY) / (rect.height / 2);
    
    const dist = Math.sqrt(rawDx*rawDx + rawDy*rawDy);
    if (dist > 1) {
      setJoystickData({ x: rawDx/dist, y: rawDy/dist });
    } else {
      setJoystickData({ x: rawDx, y: rawDy });
    }
  };

  const updateFromController = (newPos: [number, number, number], newRot: [number, number, number], newDir: string) => {
    setPos(newPos);
    setRot(newRot);
    setDirection(newDir);
  };

  return (
    <div className="space-y-6">
      <div className="relative h-96 bg-[#000000] rounded-3xl overflow-hidden border border-cyan-500/30 shadow-[0_0_30px_rgba(6,182,212,0.15)]">
        <Canvas shadows camera={{ position: [8, 8, 8], fov: 50 }}>
          <color attach="background" args={['#000000']} />
          <fog attach="fog" args={['#000000', 12, 30]} />
          
          <Suspense fallback={<Html center><div className="text-cyan-400 font-mono animate-pulse tracking-tighter uppercase text-sm">Synchronizing Core...</div></Html>}>
            <PerspectiveCamera makeDefault position={[pos[0] - 12 * Math.sin(rot[1]), pos[1] + 8, pos[2] - 12 * Math.cos(rot[1])]} />
            <OrbitControls target={[pos[0], pos[1], pos[2]]} enablePan={false} maxPolarAngle={Math.PI / 2.1} />
            
            <ambientLight intensity={0.1} />
            <spotLight position={[15, 20, 15]} angle={0.3} penumbra={1} intensity={3000} castShadow color="#00ffff" />
            <pointLight position={[-10, 10, -10]} intensity={1000} color="#ff00ff" />
            
            <Rover position={pos} rotation={rot} speed={speed} isRunning={isRunning} />
            <Obstacles />
            <RoverController 
              isRunning={isRunning} 
              speed={speed} 
              joystickData={joystickData} 
              onUpdate={updateFromController}
              pos={pos}
              rot={rot}
            />
            
            <Grid 
              infiniteGrid 
              fadeDistance={40} 
              sectionSize={5} 
              sectionThickness={2}
              sectionColor="#06b6d4" 
              cellColor="#083344" 
              cellSize={1} 
            />
            
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.01, 0]}>
              <planeGeometry args={[200, 200]} />
              <meshStandardMaterial color="#000000" roughness={0.05} metalness={0.9} />
            </mesh>
            
            <Stars radius={150} depth={50} count={4000} factor={4} saturation={0.5} fade speed={3} />
          </Suspense>
        </Canvas>
        
        <div className="absolute top-6 left-6 flex flex-col gap-2 pointer-events-none">
           <div className="px-3 py-1 bg-cyan-950/40 backdrop-blur-md rounded-md text-[10px] font-mono text-cyan-400 border border-cyan-500/30">
              POS_X: {pos[0].toFixed(2)} POS_Z: {pos[2].toFixed(2)}
           </div>
           <div className="px-3 py-1 bg-cyan-950/40 backdrop-blur-md rounded-md text-[10px] font-mono text-red-500 border border-red-500/20">
              BEARING: {((rot[1] * 180) / Math.PI).toFixed(1)}°
           </div>
        </div>

        {/* Joystick Overlay */}
        <div className="absolute bottom-8 right-8 flex items-center justify-center">
            <div 
              ref={joystickRef}
              onMouseDown={() => setIsJoystickActive(true)}
              onMouseMove={handleJoystick}
              onMouseUp={() => { setIsJoystickActive(false); setJoystickData({x:0, y:0}); }}
              onMouseLeave={() => { setIsJoystickActive(false); setJoystickData({x:0, y:0}); }}
              onTouchStart={() => setIsJoystickActive(true)}
              onTouchMove={handleJoystick}
              onTouchEnd={() => { setIsJoystickActive(false); setJoystickData({x:0, y:0}); }}
              className="w-32 h-32 bg-cyan-500/10 backdrop-blur-md rounded-full border-2 border-cyan-500/30 flex items-center justify-center relative touch-none pointer-events-auto"
            >
               <motion.div 
                 animate={{ x: joystickData.x * 40, y: -joystickData.y * 40 }}
                 className="w-12 h-12 bg-cyan-500 rounded-full shadow-[0_0_20px_#06b6d4] flex items-center justify-center"
               >
                  <div className="w-1 h-4 bg-white/40 rounded-full" />
               </motion.div>
               <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-20">
                  <div className="w-px h-full bg-cyan-500" />
                  <div className="w-full h-px bg-cyan-500" />
               </div>
            </div>
            <p className="absolute -bottom-6 text-[9px] font-mono text-cyan-500 uppercase tracking-widest">Manual Override</p>
        </div>

        <div className="absolute top-6 right-6 flex items-center gap-2 px-3 py-1 bg-black/60 backdrop-blur-md border border-cyan-500/30 rounded-full text-[10px] font-mono text-cyan-400">
          <Zap size={12} className="text-red-500" />
          <span className="tracking-widest">{Math.round(battery)}% NUCLEAR_CELL</span>
        </div>

        <div className="absolute bottom-6 left-6 pointer-events-none">
           <div className="p-4 bg-black/60 backdrop-blur-lg rounded-2xl border border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.1)]">
              <p className="text-[9px] text-red-500 uppercase tracking-[0.3em] font-bold mb-2">Probe OS vRED</p>
              <div className="flex items-center gap-3">
                 <div className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-red-500 shadow-[0_0_10px_#ef4444] animate-pulse' : 'bg-slate-700'}`} />
                 <p className="text-xs font-bold tracking-tighter text-white">{isRunning ? 'CORE_ACTIVE.EXE' : 'SYSTEM_OFFLINE'}</p>
              </div>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
           <div className="flex items-center gap-2 mb-2">
              <Zap size={14} className="text-red-500" />
              <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Engine Power</p>
           </div>
           <p className="text-xl font-bold font-mono">{speed}%</p>
        </div>
        <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-3xl border border-slate-100 dark:border-slate-800 shadow-sm">
           <div className="flex items-center gap-2 mb-2">
              <Maximize2 size={14} className="text-cyan-500" />
              <p className="text-xs text-slate-500 uppercase font-bold tracking-wider">Input Sync</p>
           </div>
           <p className="text-xl font-bold text-red-500 font-mono">
              [{joystickData.x.toFixed(1)}, {joystickData.y.toFixed(1)}]
           </p>
        </div>
      </div>

      <div className="space-y-4 px-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-widest text-slate-600 dark:text-slate-400">Master Throttle</span>
          <span className="text-sm font-mono font-bold text-red-500">{speed}% MAX</span>
        </div>
        <input 
          type="range" 
          min="0" 
          max="100" 
          value={speed} 
          onChange={(e) => setSpeed(parseInt(e.target.value))}
          className="w-full h-1.5 bg-slate-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-red-500"
        />
      </div>

      <div className="flex gap-4 pt-2">
            {!isRunning ? (
              <button 
                onClick={() => setIsRunning(true)}
                className="flex-1 h-16 bg-red-600 hover:bg-red-700 text-white font-black text-sm uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 shadow-lg shadow-red-500/20 active:scale-95 transition-all"
              >
                <Play size={20} fill="currentColor" />
                Initiate Mission
              </button>
            ) : (
              <button 
                onClick={() => setIsRunning(false)}
                className="flex-1 h-16 bg-slate-900 hover:bg-black text-white font-black text-sm uppercase tracking-widest rounded-2xl flex items-center justify-center gap-3 shadow-lg active:scale-95 transition-all border border-red-500/30"
              >
                <Square size={20} fill="currentColor" />
                Abort Link
              </button>
            )}
            <button 
              onClick={reset}
              className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-800 flex items-center justify-center"
            >
              <RotateCcw size={24} className="text-slate-500" />
            </button>
      </div>
    </div>
  );
};

const TrafficSimulator = () => {
  const [active, setActive] = useState<'red' | 'yellow' | 'green' | 'off'>('off');
  const [autoMode, setAutoMode] = useState(false);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    if (autoMode) {
      const cycle = () => {
        if (active === 'red') timeout = setTimeout(() => setActive('green'), 3000);
        else if (active === 'green') timeout = setTimeout(() => setActive('yellow'), 3000);
        else timeout = setTimeout(() => setActive('red'), 1000);
      };
      cycle();
    }
    return () => clearTimeout(timeout);
  }, [autoMode, active]);

  return (
    <div className="space-y-8 flex flex-col items-center">
      <div className="bg-slate-900 w-24 p-4 rounded-3xl space-y-4 shadow-xl border-4 border-slate-800">
        <div className={`w-16 h-16 rounded-full transition-all duration-500 shadow-inner ${active === 'red' ? 'bg-red-500 shadow-red-500/50' : 'bg-red-950'}`} />
        <div className={`w-16 h-16 rounded-full transition-all duration-500 shadow-inner ${active === 'yellow' ? 'bg-yellow-500 shadow-yellow-500/50' : 'bg-yellow-950'}`} />
        <div className={`w-16 h-16 rounded-full transition-all duration-500 shadow-inner ${active === 'green' ? 'bg-green-500 shadow-green-500/50' : 'bg-green-950'}`} />
      </div>

      <div className="w-full space-y-4">
         <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
           <button 
            onClick={() => setAutoMode(false)}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${!autoMode ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-500'}`}
           >Manual</button>
           <button 
            onClick={() => { setAutoMode(true); setActive('red'); }}
            className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${autoMode ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-500'}`}
           >Automatic</button>
         </div>

         {!autoMode && (
           <div className="grid grid-cols-3 gap-2">
              <button onClick={() => setActive('red')} className="py-2 px-4 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-lg font-medium border border-red-200 dark:border-red-800">Red</button>
              <button onClick={() => setActive('yellow')} className="py-2 px-4 bg-yellow-100 dark:bg-yellow-900/30 text-yellow-600 rounded-lg font-medium border border-yellow-200 dark:border-yellow-800">Yellow</button>
              <button onClick={() => setActive('green')} className="py-2 px-4 bg-green-100 dark:bg-green-900/30 text-green-600 rounded-lg font-medium border border-green-200 dark:border-green-800">Green</button>
           </div>
         )}

         <button 
          onClick={() => { setAutoMode(false); setActive('off'); }}
          className="w-full py-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-medium flex items-center justify-center gap-2"
         >
           <RotateCcw size={18} /> Reset System
         </button>
      </div>
    </div>
  );
};

const VoiceSimulator = () => {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('Ready for your command...');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleCommand = async (e: FormEvent) => {
    e.preventDefault();
    if (!query) return;

    setIsProcessing(true);
    setResponse('Analysing voice pattern...');

    // Simple simulation of command parsing
    setTimeout(() => {
      const q = query.toLowerCase();
      if (q.includes('light')) setResponse('Traffic light sequence updated.');
      else if (q.includes('car')) setResponse('Smart vehicle systems primed.');
      else if (q.includes('temp')) setResponse('Ambient temperature: 24.5°C.');
      else setResponse(`Processed command: "${query}". No execution required.`);
      setIsProcessing(false);
      setQuery('');
    }, 1500);
  };

  return (
    <div className="space-y-6">
      <div className="h-48 bg-slate-50 dark:bg-slate-900 rounded-2xl p-6 border border-slate-100 dark:border-slate-800 flex flex-col justify-center items-center text-center">
        <motion.div
          animate={isProcessing ? { scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] } : {}}
          transition={{ repeat: Infinity, duration: 1.5 }}
          className="mb-4"
        >
          <Mic size={48} className={isProcessing ? "text-blue-500" : "text-slate-400"} />
        </motion.div>
        <p className={`text-sm ${isProcessing ? 'text-blue-500 italic' : 'text-slate-500'}`}>{response}</p>
      </div>

      <form onSubmit={handleCommand} className="relative">
        <input 
          type="text" 
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type or simulate voice command..."
          className="w-full bg-slate-100 dark:bg-slate-800 border-none rounded-xl py-4 pl-4 pr-12 focus:ring-2 focus:ring-blue-500 outline-none"
        />
        <button 
          type="submit"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-blue-500 text-white rounded-lg"
        >
          <Play size={16} />
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {['Turn on car', 'Check status', 'Reset light'].map(cmd => (
          <button 
            key={cmd}
            onClick={() => setQuery(cmd)}
            className="text-xs bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full text-slate-500 hover:text-blue-500 transition-colors"
          >
            "{cmd}"
          </button>
        ))}
      </div>
    </div>
  );
};

const LedSimulator = () => {
  const [isOn, setIsOn] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isBlinking) {
      interval = setInterval(() => setIsOn(prev => !prev), 500);
    }
    return () => clearInterval(interval);
  }, [isBlinking]);

  return (
    <div className="space-y-8 flex flex-col items-center">
      <div className="relative h-48 w-full flex items-center justify-center bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800">
        <motion.div
          animate={{ 
            scale: isOn ? 1.1 : 1,
            boxShadow: isOn ? '0 0 40px rgba(59, 130, 246, 0.5)' : 'none'
          }}
          className={`w-24 h-24 rounded-full border-8 border-slate-200 dark:border-slate-800 flex items-center justify-center transition-colors duration-300 ${isOn ? 'bg-blue-400' : 'bg-slate-300 dark:bg-slate-700'}`}
        >
           <Zap size={40} className={isOn ? 'text-white' : 'text-slate-400'} />
        </motion.div>
      </div>

      <div className="w-full grid grid-cols-2 gap-4">
        <button 
          onClick={() => { setIsOn(!isOn); setIsBlinking(false); }}
          className={`py-4 rounded-xl font-semibold transition-all border ${isOn && !isBlinking ? 'bg-blue-500 text-white border-blue-600' : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-400'}`}
        >
          {isOn && !isBlinking ? 'TURN OFF' : 'TURN ON'}
        </button>
        <button 
          onClick={() => setIsBlinking(!isBlinking)}
          className={`py-4 rounded-xl font-semibold transition-all border ${isBlinking ? 'bg-amber-500 text-white border-amber-600' : 'bg-slate-100 dark:bg-slate-800 border-transparent text-slate-600 dark:text-slate-400'}`}
        >
          {isBlinking ? 'STOP BLINK' : 'START BLINK'}
        </button>
      </div>

      <button 
        onClick={() => { setIsOn(false); setIsBlinking(false); }}
        className="w-full py-3 bg-slate-100 dark:bg-slate-800 rounded-xl font-medium flex items-center justify-center gap-2"
      >
        <RotateCcw size={18} /> Reset Module
      </button>
    </div>
  );
};

const TempSimulator = () => {
  const [temp, setTemp] = useState(24.5);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [history, setHistory] = useState<number[]>([24.1, 24.3, 24.5, 24.4, 24.6]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isMonitoring) {
      interval = setInterval(() => {
        const variation = (Math.random() - 0.5) * 0.4;
        setTemp(prev => {
          const next = Number((prev + variation).toFixed(1));
          setHistory(h => [...h.slice(-14), next]);
          return next;
        });
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [isMonitoring]);

  return (
    <div className="space-y-6">
      <div className="bg-slate-50 dark:bg-slate-900 rounded-3xl p-6 border border-slate-100 dark:border-slate-800">
        <div className="flex items-center justify-between mb-8">
           <div className="flex items-center gap-3">
             <div className="p-3 bg-red-100 dark:bg-red-900/30 text-red-500 rounded-2xl">
                <Thermometer size={24} />
             </div>
             <div>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Ambient Temp</p>
                <p className="text-2xl font-bold font-mono">{temp}°C</p>
             </div>
           </div>
           <div className={`px-2 py-1 rounded text-[10px] font-bold uppercase ${isMonitoring ? 'bg-green-100 dark:bg-green-900/30 text-green-600' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
              {isMonitoring ? 'Live' : 'Static'}
           </div>
        </div>

        <div className="h-24 flex items-end gap-1 px-4">
           {history.map((h, i) => (
             <motion.div 
               key={i}
               initial={{ height: 0 }}
               animate={{ height: `${(h - 20) * 10}%` }}
               className="flex-1 bg-gradient-to-t from-blue-500 to-red-400 rounded-t-sm opacity-60"
             />
           ))}
        </div>
      </div>

      <div className="flex gap-4">
        {!isMonitoring ? (
          <button 
            onClick={() => setIsMonitoring(true)}
            className="flex-1 bg-blue-600 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2"
          >
            <Play size={18} /> Start Monitor
          </button>
        ) : (
          <button 
            onClick={() => setIsMonitoring(false)}
            className="flex-1 bg-red-600 text-white font-medium py-3 rounded-xl flex items-center justify-center gap-2"
          >
            <Square size={18} /> Stop
          </button>
        )}
        <button 
           onClick={() => { setTemp(24.5); setHistory([24.5]); }}
           className="p-3 bg-slate-100 dark:bg-slate-800 rounded-xl"
        >
          <RotateCcw size={20} />
        </button>
      </div>
    </div>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [activeSim, setActiveSim] = useState<SimulatorType | null>(null);
  const [settings, setSettings] = useState<AppSettings>({
    darkMode: true,
    soundEnabled: true
  });

  const simulators = [
    { id: 'car', name: 'Smart Car', icon: Car, color: 'bg-blue-500', desc: 'Control speed & direction' },
    { id: 'traffic', name: 'Traffic Light', icon: CircleDot, color: 'bg-red-500', desc: 'Sync road management' },
    { id: 'voice', name: 'Voice Command', icon: Mic, color: 'bg-purple-500', desc: 'Natural language interface' },
    { id: 'led', name: 'LED Module', icon: Zap, color: 'bg-amber-500', desc: 'Hardware visual feedback' },
    { id: 'temp', name: 'Temp Sensor', icon: Thermometer, color: 'bg-emerald-500', desc: 'Real-time monitoring' },
  ];

  useEffect(() => {
    if (settings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.darkMode]);

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-50 font-sans transition-colors duration-300 flex flex-col max-w-[480px] mx-auto shadow-2xl relative">
      
      {/* Header */}
      <header className="px-6 pt-10 pb-4 flex justify-between items-center sticky top-0 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md z-10">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {activeSim ? simulators.find(s => s.id === activeSim)?.name : 'Smart Simulator'}
          </h1>
          <p className="text-xs text-slate-500 font-medium uppercase tracking-widest mt-0.5">
            {activeSim ? 'Simulator Online' : 'System Dashboard'}
          </p>
        </div>
        {!activeSim && (
          <button 
            onClick={() => setSettings(s => ({ ...s, darkMode: !s.darkMode }))}
            className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
          >
            {settings.darkMode ? <Sun size={20} className="text-amber-400" /> : <Moon size={20} className="text-slate-600" />}
          </button>
        )}
        {activeSim && (
          <button 
            onClick={() => setActiveSim(null)}
            className="p-2 bg-slate-100 dark:bg-slate-900 text-slate-500 rounded-lg text-xs font-bold px-3"
          >
            EXIT
          </button>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 pb-24 overflow-y-auto">
        <AnimatePresence mode="wait">
          {activeTab === 'home' && !activeSim && (
            <motion.div
              key="home"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="space-y-6 pt-4"
            >
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-6 rounded-3xl text-white shadow-xl shadow-blue-500/20 relative overflow-hidden">
                <div className="relative z-10">
                  <h2 className="text-xl font-bold mb-1">Device Connectivity</h2>
                  <p className="text-blue-100 text-sm opacity-80 mb-4">All modules ready for deployment.</p>
                  <div className="flex gap-4">
                    <div className="px-3 py-1.5 bg-white/20 rounded-lg text-xs font-medium flex items-center gap-2">
                       <Zap size={14} /> WiFi Active
                    </div>
                    <div className="px-3 py-1.5 bg-white/20 rounded-lg text-xs font-medium flex items-center gap-2">
                       <Cpu size={14} /> ESP32-CAM
                    </div>
                  </div>
                </div>
                <div className="absolute -right-4 -bottom-4 opacity-10">
                   <Zap size={140} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {simulators.map((sim) => (
                  <button
                    key={sim.id}
                    onClick={() => { setActiveSim(sim.id as SimulatorType); setActiveTab('simulators'); }}
                    className="p-4 bg-slate-50 dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 text-left group hover:scale-[1.02] transition-all"
                  >
                    <div className={`w-10 h-10 ${sim.color} rounded-xl flex items-center justify-center text-white mb-4 shadow-lg`}>
                      <sim.icon size={20} />
                    </div>
                    <h3 className="font-bold text-sm mb-0.5">{sim.name}</h3>
                    <p className="text-[10px] text-slate-500 leading-tight">{sim.desc}</p>
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {activeTab === 'simulators' && activeSim && (
            <motion.div
              key={activeSim}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="pt-4"
            >
              {activeSim === 'car' && <CarSimulator />}
              {activeSim === 'traffic' && <TrafficSimulator />}
              {activeSim === 'voice' && <VoiceSimulator />}
              {activeSim === 'led' && <LedSimulator />}
              {activeSim === 'temp' && <TempSimulator />}
            </motion.div>
          )}

          {activeTab === 'simulators' && !activeSim && (
            <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex flex-col items-center justify-center h-full pt-12 text-center opacity-50">
               <Cpu size={48} className="mb-4" />
               <p>Select a simulator from the Home tab to begin.</p>
            </motion.div>
          )}

          {activeTab === 'settings' && (
            <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-4 space-y-6">
              <div className="bg-slate-50 dark:bg-slate-900 rounded-3xl p-2 border border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between p-4 border-b border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <Moon size={20} className="text-indigo-500" />
                    <span className="font-medium">Dark Mode</span>
                  </div>
                  <button 
                    onClick={() => setSettings(s => ({ ...s, darkMode: !s.darkMode }))}
                    className={`w-12 h-6 rounded-full transition-colors relative ${settings.darkMode ? 'bg-blue-500' : 'bg-slate-300'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.darkMode ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>
                <div className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <Volume2 size={20} className="text-amber-500" />
                    <span className="font-medium">Haptic & Sounds</span>
                  </div>
                  <button 
                    onClick={() => setSettings(s => ({ ...s, soundEnabled: !s.soundEnabled }))}
                    className={`w-12 h-6 rounded-full transition-colors relative ${settings.soundEnabled ? 'bg-blue-500' : 'bg-slate-300'}`}
                  >
                    <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${settings.soundEnabled ? 'left-7' : 'left-1'}`} />
                  </button>
                </div>
              </div>
              
              <div className="p-4 bg-slate-50 dark:bg-slate-900 rounded-3xl text-center border border-slate-100 dark:border-slate-800">
                <p className="text-xs text-slate-500">System Version 3.4.0 (Stable)</p>
                <p className="text-xs text-slate-500 mt-1">Environment: Node.js / React</p>
              </div>
            </motion.div>
          )}

          {activeTab === 'about' && (
            <motion.div key="about" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-4 space-y-6 text-center">
              <div className="py-12 flex flex-col items-center">
                 <div className="w-24 h-24 bg-blue-600 rounded-[2.5rem] flex items-center justify-center text-white mb-6 shadow-2xl rotate-12">
                   <Cpu size={48} />
                 </div>
                 <h2 className="text-2xl font-bold">Smart Simulator</h2>
                 <p className="text-slate-500 text-sm mt-2 max-w-[240px]">The ultimate hardware simulation environment for IoT developers.</p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-900 p-6 rounded-3xl border border-slate-100 dark:border-slate-800 text-left">
                <h3 className="font-bold mb-2">Developed By</h3>
                <p className="text-sm text-slate-500">Google AI Studio Build Team</p>
                <div className="h-px bg-slate-200 dark:bg-slate-800 my-4" />
                <h3 className="font-bold mb-2">License</h3>
                <p className="text-sm text-slate-500">Apache-2.0</p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Navigation */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] bg-white/80 dark:bg-slate-950/80 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 px-6 py-3 flex justify-between items-center z-20">
        <button 
          onClick={() => { setActiveTab('home'); setActiveSim(null); }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'home' ? 'text-blue-500' : 'text-slate-400'}`}
        >
          <Home size={20} />
          <span className="text-[10px] font-bold">Home</span>
        </button>
        <button 
          onClick={() => setActiveTab('simulators')}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'simulators' ? 'text-blue-500' : 'text-slate-400'}`}
        >
          <Cpu size={20} />
          <span className="text-[10px] font-bold">Simulators</span>
        </button>
        <div className="w-12 h-12 bg-blue-600 -mt-10 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/40 relative">
          <Zap size={24} />
        </div>
        <button 
          onClick={() => { setActiveTab('settings'); setActiveSim(null); }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'settings' ? 'text-blue-500' : 'text-slate-400'}`}
        >
          <Settings size={20} />
          <span className="text-[10px] font-bold">Settings</span>
        </button>
        <button 
          onClick={() => { setActiveTab('about'); setActiveSim(null); }}
          className={`flex flex-col items-center gap-1 transition-colors ${activeTab === 'about' ? 'text-blue-500' : 'text-slate-400'}`}
        >
          <Info size={20} />
          <span className="text-[10px] font-bold">About</span>
        </button>
      </nav>
    </div>
  );
}
