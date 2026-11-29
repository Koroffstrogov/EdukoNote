import type { ReactNode } from "react";
import { AppButton } from "../ui/AppButton";
import { StudioBrand } from "../ui/StudioBrand";

type ExercisePageLayoutProps = {
  eyebrow: ReactNode;
  title?: ReactNode;
  contextAction?: ReactNode;
  className?: string;
  navLabel?: string;
  onExit?: () => void;
  children: ReactNode;
};

export function ExercisePageLayout({
  eyebrow,
  title,
  contextAction,
  className = "",
  navLabel = "Quitter",
  onExit,
  children,
}: ExercisePageLayoutProps) {
  return (
    <main className={["app-shell", "studio-shell", "aurora-shell", className].filter(Boolean).join(" ")}>
      <nav className="app-topbar" aria-label="Navigation principale">
        <StudioBrand />
        <AppButton className="studio-exit-button" href={onExit ? undefined : "/"} onClick={onExit} tone="cream">
          <span aria-hidden="true">←</span> {navLabel}
        </AppButton>
      </nav>

      <header className="page-hero">
        {contextAction ? (
          <div className="exercise-context">
            <p className="page-eyebrow">{eyebrow}</p>
            {contextAction}
          </div>
        ) : <p className="page-eyebrow">{eyebrow}</p>}
        {title ? <h1 className="page-title">{title}</h1> : null}
      </header>

      {children}
    </main>
  );
}
