type Props = { text: string };


export default function SummaryBrief({ text }: Props) {
  return (
    <article className="card meeting-highlight-card">
      <div className="meeting-highlight-card__pill">10-Second Brief</div>
      <p className="meeting-highlight-card__text"  style={{ fontSize: "0.95rem", lineHeight: "1.5" }}>{text}</p>
    </article>
  );
}
