export function Placeholder({ title, text, phase }: { title: string; text: string; phase: string }) {
  return (
    <section class="page">
      <h1>{title}</h1>
      <div class="card">
        <p>{text}</p>
        <p class="muted">Dieser Bereich wird in Phase {phase} gebaut.</p>
      </div>
    </section>
  );
}
