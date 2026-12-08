import raelOpening from '@/assets/rael-abertura-transparente.webp';

// Abertura do app enquanto a conta e os registros chegam: Rael piscando, sem texto técnico.
export function SplashScreen() {
  return <main className="e-splash" role="status" aria-live="polite" aria-label="Abrindo o FRANGÔMETRO">
    <img className="splash-rael-chosen" src={raelOpening} width={240} height={240} alt="Rael apoiado no halter" draggable={false}/>
    <strong className="e-splash-word">FRANGÔMETRO</strong>
    <span className="e-splash-dots" aria-hidden="true"><i /><i /><i /></span>
  </main>;
}
