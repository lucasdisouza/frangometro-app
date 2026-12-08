import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet } from "./electric-parts";
import { useJournal } from "./journal-state";
import { useComplete } from "./complete-state";
import { ActivitySheet } from "./activity-sheet";
import { ActivityTools } from "./activity-manage";
import { exerciseLine, recentActivities } from "./day-activity";
import { dayLabel } from "./day-labels";

/** Caminhada, patins, corrida e outras atividades fora da musculação, na própria aba Treino. */
export function OtherActivities() {
  const j = useJournal();
  const c = useComplete();
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const list = recentActivities(j.records, all ? 30 : 3);
  return (
    <section className="training-activities">
      <span className="e-label">Outras atividades</span>
      {list.length ? (
        <ul className="part-detail-list">
          {list.map((e) => (
            <li key={e.id}>
              <span>
                <strong>{e.name}</strong>
                <small>
                  {[dayLabel(e.at), exerciseLine(e, c.baseData.weight)].filter(Boolean).join(" · ")}
                </small>
              </span>
              <b>{e.source}</b>
              <ActivityTools id={e.id} name={e.name} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="e-muted">
          Caminhada, patins, corrida e o que mais você fizer fora da musculação aparecem aqui, do
          Strava ou registrados à mão.
        </p>
      )}
      <div className="training-activities-actions">
        <Button variant="tool" size="touch" className="e-outline" onClick={() => setOpen(true)}>
          <Plus />
          Registrar atividade
        </Button>
        {list.length >= 3 && (
          <Button
            variant="tool"
            size="touch"
            className="e-outline"
            onClick={() => setAll((v) => !v)}
          >
            {all ? "Ver menos" : "Ver mais"}
          </Button>
        )}
      </div>
      <Sheet title="Atividade" open={open} close={() => setOpen(false)}>
        {open && <ActivitySheet close={() => setOpen(false)} />}
      </Sheet>
    </section>
  );
}
