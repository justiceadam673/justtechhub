import { STEPS } from "@/lib/offer";

export function Steps() {
  return (
    <section className="steps">
      <h2>From problem to product</h2>
      <ol>
        {STEPS.map(([title, text]) => (
          <li key={title}>
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
