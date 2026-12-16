import type { ReactNode } from "react";

interface CardProps {
  title?: string;
  actions?: ReactNode;
  padded?: boolean;
  children: ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

export function Card({ title, actions, padded = true, children, className, style }: CardProps) {
  return (
    <section className={`card${className ? ` ${className}` : ""}`} style={style}>
      {title && (
        <div className="card-hd">
          <h2 className="t-h2">{title}</h2>
          {actions}
        </div>
      )}
      {padded ? <div className="card-bd">{children}</div> : children}
    </section>
  );
}
