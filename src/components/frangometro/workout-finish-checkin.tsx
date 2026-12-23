import { useEffect, useRef, useState } from 'react';
import { Camera, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { checkinChallenge, getCompetitionState } from '@/lib/competition.functions';
import { raelPhrase } from '@/lib/rael-phrases';
import { useCloud } from './cloud-provider';
import type { Workout } from './complete-data';
import { dateKey } from './training-plan';
import { PopDialog } from './pop-dialog';
import { Rael } from './rael-art';
import { sensitiveWarnings } from './social-rules';
import { uploadCheckinPhoto } from './frangada-photo';
import {
  finishCheckinTargets, type FinishCheckinGroup, type FinishCheckinTarget,
} from './workout-finish-checkin-rules';

// Ponte treino -> Frangada: finalizar NÃO posta nada sozinho. Se a pessoa
// participa de desafio rolando e ainda não fez check-in hoje, esta tela pede
// confirmação, com foto opcional de prova e frase de meme do Rael editável.
// Sem conta, sem grupo/desafio ou já com check-in: segue direto pro resumo.
export function WorkoutFinishCheckin({ workout, onDone }: {
  workout: Workout; onDone: () => void;
}) {
  const cloud = useCloud();
  const localDate = dateKey(workout.end ?? workout.start);
  const [targets, setTargets] = useState<FinishCheckinTarget[] | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [posted, setPosted] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [phraseIndex, setPhraseIndex] = useState(() => Math.floor(workout.start / 86400000));
  const [caption, setCaption] = useState(() => raelPhrase('meme', Math.floor(workout.start / 86400000)));
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const finished = useRef(false);
  const done = () => { if (!finished.current) { finished.current = true; onDone(); } };

  useEffect(() => {
    if (!cloud.authReady) return;
    if (!cloud.session) { done(); return; }
    let alive = true;
    getCompetitionState()
      .then(state => {
        if (!alive) return;
        const found = finishCheckinTargets(
          state.groups as FinishCheckinGroup[], cloud.session!.user.id, localDate);
        if (!found.length) { done(); return; }
        setTargets(found);
        setSelected(found.map(t => t.challengeId));
      })
      .catch(() => { if (alive) { setTargets([]); setError('Não consegui conferir seus desafios agora. O treino já está guardado; o check-in pode ser feito na aba Frangada.'); } });
    return () => { alive = false; };
    // done é estável pelo finished ref; rodar uma vez por treino finalizado.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cloud.authReady, cloud.session, localDate, workout.id]);

  useEffect(() => () => { if (photoPreview) URL.revokeObjectURL(photoPreview); }, [photoPreview]);

  if (!targets) return null;
  const warnings = sensitiveWarnings(caption);
  const pending = targets.filter(t => selected.includes(t.challengeId) && !posted.includes(t.challengeId));
  const allPosted = targets.length > 0 && targets.every(t => posted.includes(t.challengeId));

  const confirm = async () => {
    if (!pending.length || busy) return;
    if (warnings.length && !confirmSensitive) { setConfirmSensitive(true); return; }
    setBusy(true); setError('');
    try {
      const photoPath = photo ? await uploadCheckinPhoto(photo) : undefined;
      const failures: string[] = [];
      for (const target of pending) {
        try {
          await checkinChallenge({
            data: {
              challengeId: target.challengeId, localDate, kind: 'treino',
              source: 'app', photoPath, caption: caption.trim() || undefined,
            },
          });
          setPosted(prev => [...prev, target.challengeId]);
        } catch (e) {
          failures.push(`${target.groupName}: ${e instanceof Error ? e.message : 'não deu agora'}`);
        }
      }
      if (failures.length) setError(failures.join(' · '));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Não deu agora. Tente de novo ou pule.');
    } finally { setBusy(false); }
  };

  return <PopDialog title="Check-in na Frangada?" open close={() => { if (!busy) done(); }}>
    {error && targets.length === 0
      ? <>
          <p className="e-pop-text" role="alert">{error}</p>
          <Button variant="app" size="touch" className="e-wide" onClick={done}>Continuar</Button>
        </>
      : allPosted
        ? <>
            <div className="workout-celebration"><Rael pose="comemorando" /></div>
            <p className="e-pop-text" role="status">Check-in feito em {targets.map(t => t.groupName).join(', ')}. O sofá viu e chorou.</p>
            <Button variant="app" size="touch" className="e-wide" onClick={done}><Check />Continuar</Button>
          </>
        : <>
            <p className="e-pop-text">Treino guardado. Quer marcar o check-in de hoje nestes desafios? Nada entra sem você confirmar, e carga, peso e dieta não aparecem.</p>
            <div className="finish-checkin-targets">
              {targets.map(target => {
                const isPosted = posted.includes(target.challengeId);
                return <label className="c-checkbox finish-checkin-target" key={target.challengeId}>
                  <input type="checkbox" disabled={busy || isPosted}
                    checked={isPosted || selected.includes(target.challengeId)}
                    onChange={e => setSelected(prev => e.target.checked
                      ? [...prev, target.challengeId]
                      : prev.filter(id => id !== target.challengeId))} />
                  <span><strong>{target.groupName}</strong><small>{target.challengeTitle}{isPosted ? ' · check-in feito' : ''}</small></span>
                </label>;
              })}
            </div>

            <div className="finish-checkin-meme">
              {photoPreview
                ? <div className="frangada-photo-preview">
                    <img src={photoPreview} alt="Foto do seu check-in" />
                    {caption.trim() && <span className="finish-checkin-caption">{caption.trim()}</span>}
                    <button type="button" disabled={busy}
                      onClick={() => { setPhoto(null); setPhotoPreview(''); }}>Trocar foto</button>
                  </div>
                : <>
                    <div className="workout-celebration"><Rael pose="comemorando" /></div>
                    {caption.trim() && <p className="finish-checkin-caption-standalone">{caption.trim()}</p>}
                    <label className="frangada-photo-pick">
                      <Camera aria-hidden="true" />Foto de prova (opcional)
                      <input type="file" accept="image/*" capture="environment" aria-label="Foto do check-in"
                        onChange={e => {
                          const file = e.target.files?.[0];
                          if (file) { setPhoto(file); setPhotoPreview(URL.createObjectURL(file)); }
                        }} />
                    </label>
                  </>}
              <label className="e-field">Frase do meme · opcional
                <input value={caption} maxLength={120}
                  onChange={e => { setCaption(e.target.value); setConfirmSensitive(false); }} />
              </label>
              <div className="social-actions">
                <Button variant="tool" size="touch" disabled={busy}
                  onClick={() => {
                    const next = phraseIndex + 1;
                    setPhraseIndex(next); setCaption(raelPhrase('meme', next)); setConfirmSensitive(false);
                  }}>Outra frase do Rael</Button>
                <Button variant="tool" size="touch" disabled={busy}
                  onClick={() => { setCaption(''); setConfirmSensitive(false); }}>Sem frase</Button>
              </div>
            </div>

            {warnings.length > 0 && <p className="social-warn" role="alert">
              A frase parece conter {warnings.join(', ')} e o grupo vai ver. Toque em confirmar de novo pra postar assim mesmo.
            </p>}
            {error && <p className="e-auth-error" role="alert">{error}</p>}
            <Button variant="app" size="touch" className="e-wide" disabled={busy || !pending.length}
              onClick={() => void confirm()}>
              <Check />{busy ? 'Fazendo check-in…' : `Confirmar check-in${pending.length > 1 ? ` em ${pending.length} desafios` : ''}`}
            </Button>
            <Button variant="tool" size="touch" className="e-wide e-outline" disabled={busy} onClick={done}>
              Agora não
            </Button>
          </>}
  </PopDialog>;
}
