import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, MeasuringStrategy, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';

// Reordenar arrastando, como no Hevy: ao segurar a alça, todos os exercícios encolhem até o nome,
// para ver a ordem inteira enquanto move. Soltou, volta ao normal.
export { arrayMove };
export const orderKeys = (ids: string[]) => ids.map((id, i) => `${id}#${i}`);

function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === 'auto' || o === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}

export function SortableList({ ids, onMove, children, className = '' }: { ids: string[]; onMove: (from: number, to: number) => void; children: ReactNode; className?: string }) {
  const [compact, setCompact] = useState(false);
  const anchor = useRef<{ el: HTMLElement; top: number } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  // Ao encolher, a alça segurada sobe na tela; rola o mesmo tanto para ela ficar sob o dedo.
  useLayoutEffect(() => {
    const a = anchor.current;
    if (!compact || !a) return;
    const diff = a.el.getBoundingClientRect().top - a.top;
    const sp = scrollParent(a.el);
    if (diff) (sp ?? document.scrollingElement ?? document.documentElement).scrollTop += diff;
  }, [compact]);
  const release = () => { anchor.current = null; setCompact(false); };
  // Soltou o dedo (arrastando ou não, dentro ou fora da lista): volta ao normal.
  useEffect(() => {
    if (!compact) return;
    const end = () => release();
    window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
    return () => { window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); };
  }, [compact]);
  return <div className={`sortable-list ${className}`} data-compact={compact}
    onPointerDownCapture={e => { const grip = (e.target as HTMLElement).closest<HTMLElement>('.sortable-grip'); if (grip && !compact) { anchor.current = { el: grip, top: grip.getBoundingClientRect().top }; setCompact(true); } }}
>
    <DndContext sensors={sensors} collisionDetection={closestCenter} measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={() => setCompact(true)}
      onDragCancel={release}
      onDragEnd={({ active, over }) => { const from = ids.indexOf(String(active.id)); const to = over ? ids.indexOf(String(over.id)) : -1; if (from >= 0 && to >= 0 && from !== to) onMove(from, to); release(); }}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}</SortableContext>
    </DndContext>
  </div>;
}

export function SortableRow({ id, label, head, children, className = '' }: { id: string; label: string; head: ReactNode; children?: ReactNode; className?: string }) {
  const s = useSortable({ id });
  return <div ref={s.setNodeRef} className={`sortable-row ${className}`} data-dragging={s.isDragging} style={{ transform: CSS.Translate.toString(s.transform), transition: s.transition }}>
    <div className="sortable-head">
      <button type="button" ref={s.setActivatorNodeRef} className="sortable-grip" aria-label={`Arrastar ${label} para mudar a ordem`} title="Segure e arraste" {...s.attributes} {...s.listeners}><GripVertical /></button>
      {head}
    </div>
    {children && <div className="sortable-body">{children}</div>}
  </div>;
}
