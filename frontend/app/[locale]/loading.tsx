import { StarMark } from '../../components/icons';

export default function Loading() {
  return (
    <main className="standalone-state loading-state" aria-live="polite" aria-busy="true">
      <div className="state-mark pulse" aria-hidden="true"><StarMark size={30} /></div>
      <p className="section-kicker">Universe of Ilm</p>
      <span className="visually-hidden">Loading…</span>
    </main>
  );
}
