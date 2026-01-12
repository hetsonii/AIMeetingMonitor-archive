import type { PropsWithChildren, ReactNode } from 'react';

type Props = {
  title?: ReactNode;
  extra?: ReactNode;
  className?: string;
};

export default function SectionCard({
  title,
  extra,
  className,
  children,
}: PropsWithChildren<Props>) {
  const classes = ['mm-section-card', className].filter(Boolean).join(' ');

  return (
    <section className={classes}>
      {(title || extra) && (
        <header className="mm-section-card__header">
          {title && <h3 className="mm-section-card__title">{title}</h3>}
          {extra && <div className="mm-section-card__extra">{extra}</div>}
        </header>
      )}
      <div className="mm-section-card__body">{children}</div>
    </section>
  );
}
